// Monta un coche completo: carrocería, cristales, faros, ruedas, interior y luces. Las mallas llegan hechas (horno.js); aquí se visten.
import * as THREE from 'three';
import { ZONES } from '../../engine/index.ts';
import { MODELS } from './modelos.js';
import { atlasMaps } from './body.js';
import { paintAside } from './atlas.js';
import { assemble, cabinFor, specFor, sinIndice } from './inventados/montar.js';
import { drawCluster, clusterOf } from './interior.js';
import { damageUniforms, damageable, PART } from './damage.js';
import { bucketMaterial, cutDepth, flakeOf, glassMaterial, lively, packMaterial, paintMaterial, paintUniforms, slice } from './paint.js';
import { calliper, rimMaterial, rimPaint } from './wheel.js';
import { neonLight } from './neon.js';
import { stockLook } from '../aspecto.js';
import { buildKit, neonPath, ownPaint, tipsOf } from './tuning.js';
import { fitRim, loadPieces } from './piezas.js';
import { BRANDS } from './inventados/marcas.js';
import { crestMat } from './mats.js';
import { wrapTexture } from './vinilos.js';
import { Driver } from './driver.js';
import { dressSeat } from '../piloto.js';
import { unpack } from './horno.js';
export { drawCluster, MODELS };

const MeshShade = {}; // material invisible, solo sombra
const PI = Math.PI;
let MIR; const mirrorMat = () => MIR ||= new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: .02, metalness: 1 });


let CAP; const capGeo = () => CAP ||= new THREE.PlaneGeometry(.054, .054), capAt = new WeakMap();
/** Hasta dónde sale el centro de una llanta, para pegar ahí el emblema. */
function capZ(g) { if (!capAt.has(g)) { const P = g.attributes.position; let z = -9; for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i), P.getY(i)) < .024) z = Math.max(z, P.getZ(i)); capAt.set(g, z > -9 ? z + .0012 : .06); } return capAt.get(g); }
// ---------- plantilla por modelo (geometrías compartidas) ----------
const cache = {}, wait = {};
/** Descomprime la plantilla de un modelo. Hay que esperarla antes de `createCar`. */
const shared = {}, common = k => shared[k] ||= unpack(k);
export const loadModel = id => wait[id] ||= Promise.all([unpack(id, !!specFor(id)), loadPieces(), ...(specFor(id) ? [common('inv-comun'), common('cab-' + cabinFor(id))] : [])]).then(async ([T, , C, K]) => { const D = C && await paintAside(T.trace); if (C) T = assemble(id, T, C, K); return adopt(id, T, D); });
export const isLoaded = id => !!cache[id], fichaOf = id => specFor(id) || MODELS[id];
/** Suelta un modelo inventado que ya no se usa: libera su memoria y la de la tarjeta. Se puede volver a cargar. */
export function dropModel(id) {
  const T = cache[id]; if (!T || !T.trace) return false; delete cache[id]; delete wait[id]; const G = new Set(), add = g => { if (g?.isBufferGeometry) G.add(g); }; [T.B.body, T.B.glass, T.B.lamp, T.B.low.body, T.B.low.glass, T.kit.geo, T.kitLow, T.guts, T.bulbs, T.bowls, T.third, T.bucketGeo, T.tail, ...Object.values(T.shells), ...T.mirrors.map(q => q.geo), ...T.rest.map(q => q.geo), ...Object.values(T.tipGeo || {}), ...(T.kits ? [...T.kits.values()].map(k => k.geo) : [])].forEach(add); T.wheel.group.traverse(o => add(o.geometry)); add(T.wheel.near); add(T.wheel.far); for (const g of G) g.dispose(); for (const t of Object.values(T.B.maps)) t.dispose(); T.wheel.group.getObjectByName('giro').material.map?.dispose(); for (const r of T.rest) { r.mat.map?.dispose(); r.mat.dispose(); } return true;
}
/** Completa una plantilla con lo que no se puede guardar: texturas, cuadro vivo y trozos de la malla de piezas. */
export function adopt(id, T, D) { T.spec = fichaOf(id); T.driver = sinIndice(T.driver); T.B.maps = T.B.ext ? plain() : atlasMaps(D || T.B.maps); T.inter.cluster = clusterOf(T.inter.group, id); T.kit.sub = k => slice(T.kit.geo, T.kit.range[k]); return cache[id] = T; }

/** Las carrocerías de artista llevan el color en los vértices: sus texturas son un punto. */
const dot = v => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; }, plain = () => ({ detail: dot(0), aux: dot(255), height: dot(0) }), NONE = { aux: dot(0) };
const NQ = new THREE.Euler(), BQ = new THREE.Quaternion(), BX = new THREE.Vector3(1, 0, 0), BY = new THREE.Vector3(0, 1, 0);
/** Piezas sueltas a la medida de un modelo ya cargado, para enseñarlas en la tienda. */
export const ownParts = { rim: id => cache[id]?.wheel.near || null, wing: (id, w) => { const T = cache[id], k = T && w !== 'serie' ? buildKit(T, { ...stockLook(), spoiler: w }) : null; return k && k.geo; } };
export function createCar(id, color) {
  const T = cache[id], { spec, B } = T, root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const u = paintUniforms(B.maps), mine = { value: 0 }, paint = paintMaterial(u, color, 0, B.ext), glass = glassMaterial(B.maps, .46, GLOSS, 0, spec.big ? [spec.cx - .3, spec.cx - .55] : undefined), lampGlass = glassMaterial(B.maps, .03, 1.5, 1); u.uRoof.value.fromArray(T.inter.roof); u.uBelt.value = spec.beltY + .10; if (spec.big) u.uFit.value.set(4.02 / spec.length, spec.am, 1.44 / spec.height, .83 / spec.halfWidth);
  B.body.boundingBox || B.body.computeBoundingBox(); const U = damageUniforms(B.body.boundingBox, spec.axle, spec.wheelR, spec.halfWidth, T.P), mats = [], own = new Map(); const hurt = m => { if (!own.has(m)) own.set(m, damageable(m.clone(), U)); return own.get(m); }, keep = m => { mats.push(m); return m; };
  keep(lively(damageable(paint, U, 'paint'), mine, false)); keep(lively(damageable(glass, U, 'glass'), mine)); keep(lively(damageable(lampGlass, U, 'lens'), mine));
  const mesh = (g, m, to = chassis) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; to.add(o); return o; };
  const body = mesh(B.body, paint); body.customDepthMaterial = damageable(cutDepth(B.ext ? NONE : B.maps), U, 'depth');
  // la sombra la proyecta la malla sencilla: mismo contorno con doce veces menos triángulos
  const shade = mesh(B.low.body, MeshShade.m ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); shade.customDepthMaterial = body.customDepthMaterial; shade.castShadow = true;
  if (T.bucketGeo) mesh(T.bucketGeo, keep(damageable(bucketMaterial(B.maps, spec.lampWall, spec.lampClear ?? (spec.lampWall ? 0 : 1)), U)));
  // piezas en relieve: una sola malla mientras todo está en su sitio; por partes cuando algo se suelta
  const kitM = keep(lively(damageable(ownPaint(packMaterial(u)), U), mine)); kitM.color.set(color); const kitC = keep(lively(trimmed(damageable(ownPaint(packMaterial(u)), U), spec, 1), mine)); const gutsM = keep(lively(trimmed(damageable(packMaterial(u), U), spec, 0), mine)); kitC.color = gutsM.color = kitM.color; const kit = mesh(T.kit.geo, kitM), badges = T.rest.map(r => mesh(r.geo, hurt(r.mat))); let split = null, guts = null;
  const bulbM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: .1, emissive: '#fff0d8', emissiveIntensity: .3 }), U)), bowlM = keep(lively(damageable(new THREE.MeshStandardMaterial({ color: '#d6dbe0', roughness: .10, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1.2, emissive: '#ffe9c8', emissiveIntensity: 0 }), U), mine)), thirdM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#5a0406', emissive: '#ff1a10', emissiveIntensity: 0 }), U));
  const lensM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#e6ebef', roughness: .08, metalness: .25, emissive: '#fff0d8', emissiveIntensity: .12, envMapIntensity: 1.3 }), U)), redM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#4a0406', roughness: .25, emissive: '#ff1a10', emissiveIntensity: .5 }), U)); // siguen la chapa, como su carcasa
  mesh(T.bulbs, bulbM); mesh(T.bowls, bowlM); mesh(T.third, thirdM); mesh(B.lamp, lampGlass).renderOrder = 3; const glassM = mesh(B.glass, glass); glassM.renderOrder = 4;
  // escape: el tubo (en ejes del coche, gira sobre su boca) y el fogonazo, apagado casi siempre
  if (!T.tail.attributes.normal) T.tail.setAttribute('normal', T.tail.attributes.position); /* los eléctricos no llevan escape: malla vacía */ const tail = mesh(T.tail, kitM), flameM = keep(flameMaterial()), flame = new THREE.Mesh(flameGeo(), flameM); flame.position.set(spec.exhaust[0] - .07, spec.exhaust[1], spec.exhaust[2]); flame.visible = false; flame.frustumCulled = false; flame.renderOrder = 7; flame.userData.near = true; chassis.add(flame); const tailAt = new THREE.Vector3(...spec.exhaust);
  // interior propio (el volante y el cuadro son individuales)
  const inter = T.inter.group.clone(true); chassis.add(inter); let driver = null, garb = null;
  let crushed = [0, 0, 0, 0], neon = null, lit = 0, inTint = .04, inWin = null, outWin = null, tipOn = false, worn = [null, 2048]; const inShadow = []; inter.traverse(o => { if (o.castShadow) { inShadow.push(o); o.castShadow = false; } }); // solo hace falta dentro
  let steer = null, idx = []; T.inter.group.traverse(o => idx.push(o)); let i = 0; inter.traverse(o => { if (idx[i] === T.inter.steer) steer = o; i++; });
  const mir = { C: inter.getObjectByName('mirrorC') }, mirPos = { C: [spec.eye[0] - .1, spec.eye[1] + .06, 0] };
  for (const q of T.mirrors) { mir[q.side] = mesh(q.geo, mirrorMat()); mirPos[q.side] = q.pos; }
  const wheels = [];
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), w = T.wheel.group.clone(); if (sz < 0) w.rotation.y = PI; spin.add(w); pivot.add(spin);
    const bl = w.getObjectByName('giro'); bl.material = bl.material.clone(); mats.push(bl.material); const cal = mesh(calliper(), rimMaterial(), pivot); if (sz < 0) cal.rotation.y = PI; if (sx > 0) cal.scale.x = -1;
    pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot); wheels.push({ x: sx * spec.axle, z: sz * spec.track, pivot, spin, wheel: w, face: w.getObjectByName('cara'), inner: w.children[1], blur: bl, cal, front: sx > 0, side: sz, heat: glowRing(T.wheel.disc, w, mats) });
  }
  // tapa del buje con el emblema de la marca, como en los coches de verdad
  const caps = BRANDS[spec.brand] ? wheels.map(w => { const m = mesh(capGeo(), crestMat(spec.brand), w.wheel); m.renderOrder = 1; return m; }) : [], recap = () => { if (caps.length) { const z = capZ(rimOn.near); for (const m of caps) m.position.z = z; } };
  // ---------- piezas sueltas: cada una es un grupo que se mueve entero (chapa, plásticos y matrícula) ----------
  const state = [0, 0, 0, 0, 0, 0]; // por pieza: 0 en su sitio, 0..1 colgando, 2 fuera
  function open() {
    if (split) return; split = [0, 1, 2, 3, 4, 5].map(k => { const g = new THREE.Group(); chassis.add(g); g.userData.home = chassis; const s = T.kit.sub(k); if (s) mesh(s, k ? kitM : kitC, g).userData.near = true; if (k > 0 && k < 4) { const m = keep(lively(damageable(paintMaterial(u, paint.color, k, B.ext), U, 'paint'), mine, false)); m.userData.shell = true; const o = mesh(T.shells[k], m, g); o.userData.near = true; g.userData.shell = m; } return g; });
    T.rest.forEach((r, i) => { split[r.part].add(badges[i]); }); T.mirrors.forEach(q => split[q.part].add(mir[q.side])); guts = mesh(T.guts, gutsM); guts.userData.near = true; mount();
  }
  // ---------- taller de tuning: piezas añadidas, vinilo, acabado, llantas y lunas ----------
  const RIMS0 = { near: T.wheel.near, far: T.wheel.far, inner: T.wheel.group.children[1].geometry, veil: T.wheel.group.getObjectByName('giro').geometry, map: T.wheel.group.getObjectByName('giro').material.map, pitch: T.wheel.pitch }; let rimOn = RIMS0; recap(); // llanta montada: la de serie o una del taller
  let extra = null, look = '', shadeOf = .46, gloss = GLOSS; const extras = [], clearKit = () => { for (const o of extras) o.removeFromParent(); extras.length = 0; };
  function mount() { clearKit(); if (!extra) return; const whole = mesh(extra.geo, kitM); whole.castShadow = true; whole.userData.near = true; whole.name = 'tuning'; whole.visible = !split || kit.visible; extras.push(whole); if (split) split.forEach((g, k) => { const s = slice(extra.geo, extra.range[k]); if (!s) return; const o = mesh(s, k ? kitM : kitC, g); o.castShadow = o.userData.near = true; o.visible = !kit.visible; extras.push(o); });
    for (const [m, L] of Object.entries(extra.glow || {})) for (const q of L) { const o = mesh(q.geo, m === 'luz' ? lensM : redM, split ? split[q.part] : chassis); o.userData.near = true; o.userData.own = true; extras.push(o); } }
  const FINISH = { brillo: [-1, -1, 1, 0, .02], satinado: [.40, -1, .30, 0, .42], mate: [.72, .12, .05, 0, .6], perlado: [-1, -1, 1, 1, .02], cromo: [.07, 1, .5, 0, .02] }, SKIN = { color: 0, negro: 1, carbono: 2, blanco: 3, propio: 4 }, RIM = { negro: ['#0c0d0f', .30, .2], blanco: ['#e9ebea', .34, 0], antracita: ['#33363b', .34, .6], oro: ['#b88a2c', .30, .75], bronce: ['#6d4a2a', .34, .75], rojo: ['#a30d10', .32, .1] };
  const show = on => { kit.visible = !on; if (extras[0]) extras[0].visible = !on; if (guts) guts.visible = on; split?.forEach((g, k) => { g.visible = on && state[k] < 2 || g.parent !== chassis; for (const o of g.children) if (o.userData.near && !o.userData.own && !T.rest.some((r, i) => badges[i] === o)) o.visible = on; }); if (!on) split?.forEach(g => { g.visible = true; }); };
  const seatOf = () => { if (!T.seat) return chassis; const g = new THREE.Group(); g.position.set(...T.seat); chassis.add(g); return g; };
  const BB = B.body.boundingBox, car = { size: new THREE.Vector3(BB.max.x, BB.max.y, BB.max.z),
    id, spec, root, chassis, body, mirPos, wheels, steer, interior: inter, cluster: T.inter.cluster, paint, state, mine, dirt: 0, pipe: 1,
    setColor(c) { paint.color.set(c); kitM.color.set(c); split?.forEach(g => g.userData.shell?.color.set(c)); u.uFlake.value = flakeOf(c); },
    /** Aspecto del taller de tuning (src/aspecto.js), o nada para dejarlo de serie. `n`: lado del lienzo del vinilo. */
    setLook(L, n = 2048) {
      if (!this.peek) worn = [L, n];       const key = L ? JSON.stringify(L) + n : ''; if (key === look) return; look = key; const f = FINISH[L?.finish] || FINISH.brillo, skin = [SKIN[L?.hoodSkin] || 0, SKIN[L?.roofSkin] || 0], [h0, h1, h2, hy] = T.P.hood; u.uFin.value.set(f[0], f[1], f[2], spec.height - .16); u.uPearl.value = f[3]; paint.clearcoatRoughness = kitM.clearcoatRoughness = kitC.clearcoatRoughness = f[4]; split?.forEach(g => { if (g.userData.shell) g.userData.shell.clearcoatRoughness = f[4]; }); u.uSkin.value.set(...skin, T.P.hoodX[0], T.P.hoodX[1]); u.uHd.value.set(h0, h1, h2, hy); if (L) { u.uTonoC.value.set(L.ch); u.uTonoT.value.set(L.cr); }
      const w = JSON.stringify(L && [...WRAPS.map(k => L[k]), n]); if (w !== this.wrapKey) { this.wrapKey = w; if (!this.peek) u.tWrap.value?.dispose(); u.tWrap.value = L ? wrapTexture(L, n) : null; u.uWrap.value = u.tWrap.value ? 1 : 0; }
      extra = L ? buildKit(T, L) : null; u.uAla.value = L && L.spoiler !== 'serie' ? 1 : 0; mount(); show(!!this.loose); const wide = { anchas: .022, rally: .042 }[L?.arches] || 0, rimC = L?.rims === 'propio' ? [L.cw, .30, .25] : RIM[L?.rims], rm = rimC ? rimPaint(...rimC) : rimMaterial(); rimOn = L && fitRim(T, L.design) || RIMS0; recap(); for (const q of wheels) { q.face.material = rm; q.face.geometry = rimOn[car.far ? 'far' : 'near']; q.inner.geometry = rimOn.inner; q.blur.geometry = rimOn.veil; q.blur.material.map = rimOn.map; q.blur.material.color.set(rimC?.[0] || (rimOn !== RIMS0 && GILT[L.design]) || '#ffffff'); q.z = Math.sign(q.z) * (spec.track + wide); q.pivot.position.z = q.z; }
      { const g = L && tipsOf(T, L.tips); tipOn = !!g; tail.geometry = g || T.tail; flame.position.z = L?.tips === 'central' ? 0 : spec.exhaust[2]; this.shakeExhaust(0, 0, 0); const cc = L?.calipers === 'propio' ? [L.cc, .30, .05] : CAL[L?.calipers], cal = cc ? rimPaint(...cc) : rimMaterial(); for (const q of wheels) q.cal.material = cal; const c = L && L.neon !== 'serie'; if (c && !neon) neon = neonLight(spec, root, chassis, wheels, q => neonPath(T, q)); neon?.set(c ? L : null); neon?.hurt(crushed); }
      { const b = { blanco: '#cfe2ff', amarillo: '#ffc63a', propio: L?.cb }[L?.beam] || '#fff0d8'; bulbM.emissive.set(b); lensM.emissive.set(b); bowlM.emissive.set(L && L.beam !== 'serie' ? b : '#ffe9c8'); lampGlass.userData.u.uCol.value.set(L?.beam === 'amarillo' ? '#7a5200' : '#000'); this.beam = L && L.beam !== 'serie' ? b : null; }
      { const g = glass.userData.u, t = L?.tint || 'serie', dyed = SHADE[t] > .2 && t !== 'serie', w = L?.wind || 'serie', film = dyed ? 1 : 0, band = w === 'franja' ? spec.height - (spec.big ? .20 : .17) : 9; shadeOf = SHADE[t] ?? .46; g.uCol.value.set(L ? L.ct : '#000'); gloss = t === 'espejo' ? 4.2 : GLOSS; inTint = dyed ? Math.min(.30, shadeOf * .26) : .04; outWin = [w === 'igual' ? shadeOf : t === 'claras' ? .10 : .46, w === 'igual' ? film : 0, band, film]; inWin = [.04, 0, band, film]; this.setCockpit(!!this.inside); }
    },
    /** Viste el coche con otro aspecto y otro color solo mientras dura `draw`: para las fotos pequeñas de la tienda. */
    glimpse(L, color, draw) {
      const t = u.tWrap.value, on = u.uWrap.value, k = this.wrapKey, was = '#' + paint.color.getHexString(), W = worn, same = W[0] && L && WRAPS.every(q => W[0][q] === L[q]); this.peek = true; this.setColor(color); this.setLook(L, same ? W[1] : 512); draw();
      if (u.tWrap.value !== t) u.tWrap.value?.dispose(); u.tWrap.value = t; u.uWrap.value = on; this.wrapKey = k; this.setLook(...W); this.setColor(was); this.peek = false;
    },
    // giro de una rueda: ángulo acumulado (rad) y velocidad (rad/s). La pantalla solo enseña un giro si los radios avanzan menos de medio hueco por imagen:
    // más deprisa parecerían parados o hacia atrás, así que el giro visible se satura ahí y encima se funde un velo de movimiento que deja ver los radios.
    spin(i, angle, speed) {
      const w = wheels[i], cap = rimOn.pitch * .30, d = angle - (w.last ?? angle); w.last = angle; w.va = (w.va || 0) + (Math.abs(d) < 40 ? cap * Math.tanh(d / cap) : 0);
      const lim = rimOn.pitch * 30, k = .84 * Math.max(0, Math.min(1, (Math.abs(speed) - lim * .5) / 80)); w.blur.visible = k > .01; w.blur.material.opacity = k; w.spin.rotation.z = -w.va; w.blur.rotation.z = 0;
    },
    // d: daños del motor de física, o null para un coche nuevo. Devuelve las piezas que acaban de desprenderse
    setDamage(d) {
      this.dv = d ? d.version : -1; this.bent = d && (d.toe.some(q => q) ? d : null); U.uOn.value = d && (d.level > 0 || d.scrape.some(q => q > .02) || d.partLevel('glass') > 0) ? 1 : 0;
      for (let i = 0; i < ZONES; i++) { U.uCr.value[i] = d ? d.ratio(i) : 0; U.uSc.value[i] = d ? d.scrape[i] : 0; U.uGl.value[i] = d ? d.ratio(i, 'glass') : 0; }
      // estado de cada pieza: función solo del aplastamiento, así el taller y la pista enseñan lo mismo
      const r = i => d ? d.ratio(i) : 0, hang = (v, a, b) => v < a ? 0 : v < b ? .15 + .85 * (v - a) / (b - a) : 2, f = Math.max(r(0), r(1), r(2)), b = Math.max(r(5), r(6), r(7)), was = [...state], off = [];
      state[1] = hang(f, .20, .46); state[2] = hang(b, .20, .46); state[3] = Math.min(1, Math.max(0, (Math.max(r(1), .8 * r(0), .8 * r(2)) - .16) / .40)); state[4] = hang(r(9) + .4 * r(0), .16, .34); state[5] = hang(r(3) + .4 * r(2), .16, .34);
      for (let k = 1; k < 6; k++) if (state[k] === 2 && was[k] < 2) off.push(k); crushed = [f, Math.max(r(3), r(4)), b, Math.max(r(8), r(9))]; neon?.hurt(crushed); const loose = state.some(v => v > 0); if (loose) open(); this.loose = loose;
      this.lean = { front: Math.sign(r(2) - r(0)) || 1, rear: Math.sign(r(5) - r(7)) || 1 }; U.uLoose.value = [state[1] > 0 ? 1 : 0, state[2] > 0 ? 1 : 0, state[3] > 0 ? 1 : 0]; for (let k = 1; k < 6; k++) if (state[k] < 2) this.recall(k); show(loose); this.shake(0, 0); return off;
    },
    /** Coloca lo que cuelga; en marcha, el viento y los baches lo sacuden. */
    shake(t, speed) {
      if (!this.loose || !split) return; const w = Math.min(1, speed / 25), n = (a, b) => Math.sin(t * a + b) * Math.sin(t * a * .37 + b * 2.1), put = (k, px, py, pz, rx, ry, rz) => { const g = split[k]; if (g.parent !== chassis) return; g.rotation.set(rx, ry, rz, 'YXZ'); g.position.set(px, py, pz).sub(BP.set(px, py, pz).applyEuler(g.rotation)); };
      const H = spec.halfWidth; { const s = state[1], d = this.lean.front; if (s < 2) put(1, spec.axle + .42, .56, -d * H * .86, d * s * (.055 + .012 * w * n(31, 1)), -d * s * (.030 + .010 * w * n(23, 2)), -.02 * s); } { const s = state[2], d = this.lean.rear; if (s < 2) put(2, -spec.axle - .42, .60, -d * H * .86, d * s * (.060 + .014 * w * n(29, 3)), d * s * (.030 + .010 * w * n(21, 4)), .02 * s); }
      { const s = state[3], x = T.P.hoodX[0] + .02, y = T.hoodY; put(3, x, y, 0, .03 * s * this.lean.front, 0, s * (.20 + .018 * w * n(17, 5))); }
      for (const k of [4, 5]) { const q = T.mirrors.find(m => m.part === k), s = state[k]; if (s < 2) put(k, ...q.root, (k === 5 ? 1 : -1) * s * (.32 + .06 * w * n(37, k)), (k === 5 ? 1 : -1) * s * .5, 0); }
    },
    /** Entrega una pieza desprendida para que la mueva otro (vuela por la pista); `recall` la recupera al reparar. */
    release(k, scene) { const g = split[k]; g.visible = true; root.updateMatrixWorld(true); scene.attach(g); const c = k === 1 ? spec.big ? [spec.box[2] - .14, .40 + spec.cy, 0] : [1.78, .40, 0] : k === 2 ? spec.big ? [spec.box[0] + .16, .42 + spec.cy, 0] : [-1.72, .42, 0] : T.mirrors.find(m => m.part === k).root; return { g, c, size: k > 3 ? .07 : .20 }; },
    recall(k) { const g = split?.[k]; if (g && g.parent !== chassis) { chassis.add(g); g.scale.set(1, 1, 1); } },
    recallAll() { for (let k = 1; k < 6; k++) this.recall(k); show(!!this.loose); this.shake(0, 0); },
    /** Rueda torcida: caída y convergencia. `steered`: la dirección ya lleva la convergencia delantera. */
    bend(i, steered) { const b = this.bent; if (!b) return; const q = wheels[i].pivot.quaternion; if (!steered || i > 1) q.multiply(BQ.setFromAxisAngle(BY, -b.toe[i])); q.multiply(BQ.setFromAxisAngle(BX, (i % 2 ? -1 : 1) * b.camber[i])); },
    // a distancia, malla ligera
    setFar(v) { if (this.far === v) return; this.far = v; for (const m of caps) m.visible = !v; body.geometry = v ? B.low.body : B.body; glassM.geometry = v ? B.low.glass : B.glass; kit.geometry = v ? T.kitLow : T.kit.geo; for (const w of wheels) { w.face.geometry = rimOn[v ? 'far' : 'near']; w.cal.visible = !v; } },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (this.mt === t) return; this.mt = t; for (const k in mir) mir[k].material = t ? t[k].mat : k === 'C' ? T.inter.mirror : mirrorMat(); },
    setBrake(v) { u.uBrake.value = v; thirdM.emissiveIntensity = v * 5; },
    setReverse(v) { u.uRev.value = v; },
    /** Disco al rojo: 0 frío .. 1 naranja vivo (admite algo más). */
    setDiscHeat(i, k) { const o = wheels[i].heat; o.visible = k > .004 && !this.far; if (!o.visible) return; const b = k * k; o.material.color.setRGB(.35 * k + 2.3 * b, .07 * b + .42 * b * b, .02 * b * b + .06 * b * b * b); }, // rojo oscuro, cereza y naranja
    /** Escape: desplazamiento de la boca (m) y giro (rad), y tamaño del fogonazo (0 apagado). */
    shakeExhaust(dy, dz, turn) { const k = tipOn ? 1 : this.pipe, q = tail.quaternion.setFromAxisAngle(BX, turn); tail.scale.set(1, k, k); tail.position.copy(tailAt).sub(BP.copy(tailAt).multiply(tail.scale).applyQuaternion(q)); tail.position.y += dy; tail.position.z += dz; },
    setFlame(k) { flame.visible = k > .02 && !spec.ev; if (!flame.visible) return; flameM.uniforms.k.value = Math.min(1.4, k); flameM.uniforms.seed.value = Math.random() * 9; const s = .55 + k * .65; flame.scale.set(s, .7 + k * .5, .7 + k * .5); },
    /** Escape de serie (0) o deportivo (hasta 1): el tubo engorda. */
    setPipe(level) { this.pipe = level ? 1.25 + .25 * level : 1; this.shakeExhaust(0, 0, 0); },
    /** Luces de cruce y posición. */
    setLights(v) { u.uPos.value = v; const L = U.uGl.value, ok = 1 - Math.min(1, Math.max(0, (Math.min(L[0], L[2]) - .4) * 3)); bulbM.emissiveIntensity = .3 + v * 16 * ok; bowlM.emissiveIntensity = v * .55 * ok; lensM.emissiveIntensity = .12 + v * 7 * ok; redM.emissiveIntensity = .5 + v * 3.5; },
    /** Mueve la luz del neón. `t`: segundos; `rev`: vueltas del motor, de 0 a 1. */
    glowNeon(t, rev = 0, over = false) { if (neon) { NQ.setFromQuaternion(wheels[0].pivot.quaternion, 'YXZ'); neon.move(t, rev, NQ.y, over); } },
    setDirt(v) { this.dirt = v; u.uDirt.value = v; },
    /** 1: el coche está a la intemperie y, si llueve, lleva gotas en la chapa. */
    setWet(v) { u.uMojado.value = v; },
    /** Equipación del piloto que va dentro, por país. */
    setKit(nat) { if (nat === garb) return; garb = nat; if (driver) { driver.T = dressSeat(T.driver, nat); driver.inside = !!this.inside; } },
    setDriver(v) { if (v && !driver) this.driver = driver = new Driver(dressSeat(T.driver, garb), keep(lively(packMaterial(NOPAINT), mine)), seatOf()); if (driver) driver.visible = v; },
    setCockpit(v) { this.inside = v; body.customDepthMaterial.userData.clear.value = v ? 1 : 0; if (driver) driver.inside = v; for (const o of inShadow) o.castShadow = v; { const g = glass.userData.u; g.uTint.value = v ? inTint : shadeOf; g.uSpec.value = v ? .10 : gloss; if (outWin) g.uWi.value.set(...(v ? inWin : outWin)); } u.uInside.value = v ? 1 : .35; },
    dispose() { neon?.dispose(); u.tWrap.value?.dispose(); mats.forEach(m => m.dispose()); own.forEach(m => m.dispose()); },
  }; car.setColor(color); return car;
}
// ---------- lo que se enciende ----------
/** Corona que brilla encima del disco: más viva en la pista que barre la pastilla. */
function glowRing(outer, to, mats) {
  const g = glowRing.g ||= new Map(); let geo = g.get(outer); if (!geo) { geo = new THREE.RingGeometry(.079, outer, 48, 4); const P = geo.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const r = (Math.hypot(P.getX(i), P.getY(i)) - .079) / (outer - .079), a = Math.atan2(P.getY(i), P.getX(i)); c.fill((.35 + .65 * Math.sin(Math.min(1, r * 1.05) * PI * .86 + .22)) * (.90 + .10 * Math.sin(a * 5)), i * 3, i * 3 + 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.set(outer, geo); }
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(m); const o = new THREE.Mesh(geo, m); o.position.z = .0125; o.visible = false; o.userData.near = true; to.add(o); return o;
}
/** Lo que queda del kit en el coche pierde lo que iba cogido a un paragolpes que ya no está en su sitio: si no, se vería flotando. */
function trimmed(m, spec, all) { // `all`: toda la zona del paragolpes; sin él, solo la tira baja que asoma por debajo
  const low = { value: new THREE.Vector3(spec.axle + spec.wheelR * .62, .30 + (spec.lift || 0), all) };
  const b = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.onBeforeCompile = (s, r) => { b.call(m, s, r); s.uniforms.uLow = low; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOn; uniform vec3 uLoose; uniform vec4 uReg, uHood; uniform vec3 uHoodX, uLow;')
    .replace('#include <clipping_planes_fragment>', 'if (uOn > 0. && (uLoose.x > 0. && vObj.x > uLow.x && vObj.y < uLow.y || uLow.z > .5 && (uLoose.x > 0. && min(vObj.x - uReg.x, mix(uHood.w + .012, uReg.y, smoothstep(.36, .44, abs(vObj.z))) - vObj.y) > 0. || uLoose.x > 0. && vObj.x > uReg.x - .24 && vObj.y - uHoodX.z < .30 || uLoose.y > 0. && min(-uReg.z - vObj.x, uReg.w - vObj.y) > 0.))) discard;\n#include <clipping_planes_fragment>'); }; m.customProgramCacheKey = () => key + '|corte'; return m;
}
/** Fogonazo: tres láminas cruzadas a lo largo del chorro, con el núcleo azul junto al tubo y la punta naranja. */
function flameGeo() {
  if (flameGeo.g) return flameGeo.g; const P = [], U = []; for (let i = 0; i < 3; i++) { const a = i * PI / 3, c = Math.cos(a) * .085, s = Math.sin(a) * .085, q = [[0, -1], [-1, -1], [-1, 1], [0, -1], [-1, 1], [0, 1]]; for (const [x, w] of q) { P.push(x * .44, w * c, w * s); U.push(-x, w); } }
  const g = flameGeo.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
const flameMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, seed: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform float k, seed; float n(float x){ return sin(x * 3.1 + seed * 7.) * .5 + sin(x * 7.7 + seed * 13.) * .3 + sin(x * 15. - seed * 5.) * .2; }
    void main(){ float x = q.x, w = (.30 + .75 * sqrt(x) * (1. - x * .72)) * (1. + .30 * n(x * 2.2)), r = abs(q.y + .16 * n(x * 1.7 + 3.) * x) / max(w, .02), e = pow(max(0., 1. - r), 1.6) * smoothstep(1., .35, x + .22 * n(q.y * 2.)) * smoothstep(0., .03, x);
      vec3 c = mix(vec3(.25, .55, 2.2), vec3(2.6, 1.05, .22), smoothstep(.02, .30, x)); c = mix(c, vec3(1.6, .28, .03), smoothstep(.45, 1., x)); c += vec3(1.4, 1.2, .9) * pow(e, 3.); gl_FragColor = vec4(c * e * k * 7., 1.); }` });
const CAL = { rojo: ['#b3100c', .30, .05], amarillo: ['#e0a800', .32, .05], azul: ['#1450b8', .30, .1], oro: ['#b88a2c', .30, .7] };
const GILT = { malla: '#d2b06a', multi: '#d2b06a', brujula: '#d8c08a', cuatro: '#e0cc98', garganta: '#b08a66', seis: '#9a7450', rally: '#f4f4f4', disco: '#f4f4f4', tramo: '#f4f4f4' }; // llantas que vienen doradas: el velo al girar también
const SHADE = { serie: .46, claras: .10, suaves: .56, medias: .70, oscuras: .86, negras: .97, espejo: .90 }, WRAPS = ['wrap', 'plate', 'c1', 'c2', 'c3', 'c4', 'cd', 'cn', 'num'];
const GLOSS = 1.95; // un cristal refleja por sus dos caras
const NOPAINT = { uFlake: { value: 0 }, uDirt: { value: 0 } }, BP = new THREE.Vector3();
