// Pruebas de las sensaciones al volante, sin navegador: npm test, o suelto con
//   node --expose-gc --max-semi-space-size=64 tools/run.mjs feel
import * as THREE from 'three';
import { makeTrack } from '../src/trackdata.js'; import { Race } from '../src/race.js';
import { Spring, noise } from '../src/feel/motion.js'; import { CUSTOM, GROUPS, PARAMS, PROFILES, Tuning } from '../src/feel/tuning.js'; import { traitsOf } from '../src/feel/traits.js';
import { VehicleFeedbackHub, EVENTS } from '../src/feel/VehicleFeedbackHub.js'; import { DynamicChaseCamera, VIEW } from '../src/feel/DynamicChaseCamera.js'; import { ProceduralVehicleAudio } from '../src/feel/ProceduralVehicleAudio.js';
import { HapticFeedbackController } from '../src/feel/HapticFeedbackController.js'; import { ScreenFeedback } from '../src/feel/ScreenFeedback.js'; import { BodyLife } from '../src/feel/BodyLife.js'; import { WheelSurfaceVFX } from '../src/feel/WheelSurfaceVFX.js'; import { FX } from '../src/fx.js';
let bad = 0, n = 0; const ok = (name, c, x = '') => { n++; if (!c) bad++; console.log(c ? '  ok   ' : '  FALLO', name, x); }, H = 1 / 240, F = 1 / 60, near = (a, b, e) => Math.abs(a - b) <= e;

// ---------- dobles: lo justo para que los módulos crean que están en el juego ----------
const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime() { }, linearRampToValueAtTime() { }, cancelScheduledValues() { } });
const node = () => ({ gain: param(1), frequency: param(440), Q: param(1), pan: param(0), playbackRate: param(1), threshold: param(0), ratio: param(1), connect() { }, start() { }, stop() { } });
class FakeAudio { constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = node(); } createBuffer(c, len, sr) { const d = new Float32Array(len); return { duration: len / sr, getChannelData: () => d }; } }
for (const k of ['Gain', 'BiquadFilter', 'Oscillator', 'BufferSource', 'DynamicsCompressor', 'WaveShaper', 'StereoPanner']) FakeAudio.prototype['create' + k] = node;
const fakeCar = () => ({ root: new THREE.Group(), chassis: new THREE.Group(), spec: { eye: [0, 1.1, -.35], bonnetCam: [.6, 1.05] }, dirt: 0, brake: 0, rev: 0, flame: 0, heat: new Float32Array(4), setBrake(v) { this.brake = v; }, setReverse(v) { this.rev = v; }, setFlame(v) { this.flame = v; }, setDiscHeat(i, v) { this.heat[i] = v; }, setDirt(v) { this.dirt = v; }, shakeExhaust() { } });
const KIT = { parts: { turbo: 'Turbo_Kit_HighBoost', exhaust: 'Exhaust_Titanium' }, settings: {} };
/** Un coche de verdad (la física del juego) en la recta del autódromo, con todos los módulos enganchados. */
function rig(build, profile = 'simcade') {
  const T = makeTrack('autodromo'), R = new Race(T, [{ model: 'c3', player: true, rank: 0, build }], 3, 'normal'), me = R.cars[0], v = me.v, t = new Tuning({ profile }), hub = new VehicleFeedbackHub(v, traitsOf('c3', build)), cam = new THREE.PerspectiveCamera(60, 1.7, .1, 100), car = fakeCar(), N = {}, pr = {}; R.begin();
  car.root.add(car.chassis); for (const e of EVENTS) { N[e] = 0; hub.on(e, () => { N[e]++; }); } const pad = { low: 0, high: 0, left: 0, right: 0, rumble(a, b, now, l, r) { this.low = a; this.high = b; this.left = l; this.right = r; } }, lens = { rush: 0, ca: .0022 };
  const fx = new FX(new THREE.Scene(), {}), chase = new DynamicChaseCamera(cam, t.v, (x, z) => T.project(x, z, v.pr.i, pr).y).attach(hub), sound = new ProceduralVehicleAudio(t.v); sound.start(new FakeAudio()); sound.attach(hub); const haptics = new HapticFeedbackController(pad, t.v).attach(hub), screen = new ScreenFeedback(lens, t.v).attach(hub), life = new BodyLife(car, hub, t.v), c = { hub, car, v, player: true }, vfx = new WheelSurfaceVFX(fx, t.v); vfx.attach(c, 0);
  const rivals = [{ v: { rpm: 3000, thr: 1 }, dist: 8, dx: .2, rel: 1 }]; let now = 0;
  const feel = () => { now += F * 1000; hub.update(F); car.root.position.set(v.x, v.pr.y, v.z); car.root.rotation.set(0, -v.th, 0); car.chassis.quaternion.identity(); life.update(F); vfx.update(F, c, 0, cam.position); chase.update(F, VIEW.near, car, v.th, false); screen.update(F); sound.update(F, rivals, 0); haptics.update(F, now); };
  const G = { T, R, v, hub, t, cam, car, N, pad, lens, fx, chase, sound, life, feel, view: VIEW.near, go(secs, ctl, each) { for (let i = 0; i < secs * 60; i++) { const u = typeof ctl === 'function' ? ctl(i * F) : ctl; for (let k = 0; k < 4; k++) { R.step(H, u); hub.tick(H); } feel(); each?.(i * F); } return G; }, back() { return Math.hypot(cam.position.x - car.root.position.x, cam.position.z - car.root.position.z); } };
  G.go(8, { throttle: 0, brake: 0, steer: 0 }); return G; // pasa el semáforo
}
const U = (throttle = 0, brake = 0, steer = 0, hand = false) => ({ throttle, brake, steer, hand });

console.log('Muelle y ruido');
{
  const run = fps => { const s = new Spring(1.5, .5); let m = 0; for (let i = 0; i < fps; i++) m = Math.max(m, s.step(1 / fps, 1)); return [s.x, m]; }, a = run(30), b = run(144); ok('igual a 30 que a 144 imágenes por segundo', near(a[0], b[0], 1e-9), a[0].toFixed(5)); ok('por debajo de 1 rebota', b[1] > 1.1, b[1].toFixed(2));
  const s = new Spring(2, 1); let over = 0; for (let i = 0; i < 300; i++) over = Math.max(over, s.step(F, 1)); ok('con amortiguación 1 llega sin pasarse', over <= 1 + 1e-9 && near(s.x, 1, 1e-3)); const e = new Spring(8, .1); e.kick(1); for (let i = 0; i < 50; i++) e.step(.7); ok('no explota con un tirón de 0,7 s', Math.abs(e.x) < 1);
  const k = new Spring(6, .22); k.kick(.05); let p = 0; for (let i = 0; i < 60; i++) p = Math.max(p, k.step(F)); ok('un empujón llega a la altura pedida', near(p, .05, .015), p.toFixed(3)); let lo = 9, hi = -9, d = 0; for (let i = 0; i < 4000; i++) { const x = noise(i * .01, 3); lo = Math.min(lo, x); hi = Math.max(hi, x); d = Math.max(d, Math.abs(x - noise(i * .01 + .001, 3))); } ok('el ruido es continuo y no sale de ±1', lo >= -1 && hi <= 1 && hi - lo > 1.2 && d < .01);
}
console.log('Ajustes');
{
  const K = Object.keys(PARAMS), t = new Tuning(); ok('de fábrica, Simcade', t.name === 'Simcade' && K.every(k => t.v[k] === PARAMS[k].simcade)); ok('los tres perfiles caben en su rango y cada parámetro tiene grupo', K.every(k => PROFILES.every(([p]) => PARAMS[k][p] >= PARAMS[k].min && PARAMS[k][p] <= PARAMS[k].max) && GROUPS.some(g => g[0] === PARAMS[k].group)));
  const v = t.v; t.cycle(1); ok('al cambiar de perfil, los módulos siguen leyendo el mismo objeto', t.v === v && t.name === 'Arcade'); t.turn('smoke', 1); ok('tocar un valor lo vuelve propio', t.profile === CUSTOM && t.v.smoke === 1.8); t.turn('smoke', -1); ok('y al deshacerlo vuelve al perfil', t.profile === 'arcade'); for (let i = 0; i < 99; i++) t.turn('smoke', 1); ok('no pasa del máximo', t.v.smoke === PARAMS.smoke.max, t.text('smoke'));
  ok('se guarda y se recupera', JSON.stringify(new Tuning(JSON.parse(JSON.stringify(t.save()))).v) === JSON.stringify(t.v)); const x = new Tuning({ profile: 'propio', values: { smoke: 'mucho', dust: 1e9, inventado: 3 } }); ok('un guardado estropeado no rompe nada', x.v.smoke === 1 && x.v.dust === PARAMS.dust.max && !('inventado' in x.v) && new Tuning('basura').name === 'Simcade');
}
console.log('Centro de sensaciones y cámara, con la física del juego');
{
  const g = rig(); g.hub.update(F); const rest = g.back(), idle = g.hub.idle; ok('parado: al ralentí, sin fuerzas', idle > .5 && Math.abs(g.hub.gLong) < 1, idle.toFixed(2)); let far = 0, up = 0, nose = 0; g.go(3, U(1), () => { far = Math.max(far, g.back()); up = Math.max(up, g.hub.gLong); nose = Math.max(nose, g.life.pitch.x); }); ok('al acelerar la cámara se queda atrás', far > rest + .3, `${rest.toFixed(2)} → ${far.toFixed(2)} m con ${up.toFixed(1)} m/s²`); ok('y el morro se levanta', nose > .004, (nose * 57.3).toFixed(2) + '°');
  g.go(12, U(1)); const fast = g.cam.fov, cruise = g.back(), kmh = g.hub.kmh; ok('a más velocidad, más campo de visión', fast > 63, `${fast.toFixed(1)}° a ${kmh.toFixed(0)} km/h`); ok('cambia de marcha y lo avisa', g.N.shift >= 2, g.N.shift); ok('sin turbo no hay descarga ni petardeo', !g.N.blowoff && !g.N.backfire && !g.hub.boost);
  let close = 99, dip = 0, lamp = 0, T0 = g.hub.disc[0]; g.go(1.6, U(0, 1), () => { close = Math.min(close, g.back()); dip = Math.min(dip, g.life.pitch.x); lamp = Math.max(lamp, g.car.brake); }); ok('al frenar se acerca', close < cruise - .3, `${cruise.toFixed(2)} → ${close.toFixed(2)} m`); ok('el morro se hunde y se enciende el freno', dip < -.008 && lamp > .9, (dip * 57.3).toFixed(2) + '°'); ok('el disco se calienta por la piel', g.hub.disc[0] > T0 + 60 && g.hub.disc[0] > g.hub.disc[2], `${T0.toFixed(0)} → ${g.hub.disc[0].toFixed(0)} °C`);
  g.go(6, U(0, 1)); ok('marcha atrás: se encienden las luces blancas', g.hub.reverse && g.car.rev > .95); g.go(1, U(1)); g.go(2, U(1)); ok('y se apagan', g.car.rev === 0);
}
console.log('Agarre, vibración y firme');
{
  const g = rig(); g.v.place(100, 0, 25); g.go(.3, U(.3)); let max = 0, rollR = 0; g.go(1.2, t => U(.3, 0, Math.min(1, t * 1.6)), () => { max = Math.max(max, g.hub.limit); rollR = Math.max(rollR, Math.abs(g.life.roll.x)); }); ok('en el límite, la señal sube', max > .3, max.toFixed(2)); ok('y la carrocería se inclina', rollR > .008, (rollR * 57.3).toFixed(2) + '°');
  const h = rig(); h.v.place(100, 0, 28); h.go(.2, U()); let hi = 0, puffs = 0; h.go(1, U(0, .2, .8, true), () => { hi = Math.max(hi, h.pad.high); }); ok('ruedas bloqueadas: vibra el motor agudo', hi > .5, hi.toFixed(2)); for (const p of h.fx.smoke?.pool ?? h.fx.puffs ?? []) puffs += p.life > 0 || p.t > 0 ? 1 : 0;
  const k = rig(); let i = 0; while (!k.T.gravel[i]) i++; i += 6; k.v.place(i * k.T.ds, (k.T.gravel[i] === 1 ? -1 : 1) * (k.T.half + 7), 24); let lo = 0; k.go(.6, U(.5), () => { lo = Math.max(lo, k.pad.low); }); ok('en la grava vibra el motor grave', lo > .4 && k.hub.gravel > .9, lo.toFixed(2)); ok('suenan las piedras', k.sound.stones.gain.value > .3, k.sound.stones.gain.value.toFixed(2)); ok('el paso del asfalto a la tierra se avisa', k.N.surface > 0 || k.hub.gravel > .9);
}
console.log('Turbo y escape');
{
  const g = rig(KIT); let b = 0, flame = 0; g.go(9, U(1), () => { b = Math.max(b, g.hub.boost); }); g.go(.6, U(), () => { flame = Math.max(flame, g.car.flame); }); ok('carga presión y silba', b > .5, b.toFixed(2)); ok('al soltar, descarga y petardea', g.N.blowoff === 1 && g.N.backfire > 0, `${g.N.blowoff} descarga, ${g.N.backfire} petardeos`); ok('y se ve el fogonazo', flame > .3, flame.toFixed(2));
}
console.log('Perfiles');
{
  const m = p => { const g = rig(undefined, p); let far = 0; const r = g.back(); g.go(2.5, U(1), () => { far = Math.max(far, g.back()); }); return far - r; }, [a, b, c] = ['realista', 'simcade', 'arcade'].map(m); ok('de realista a arcade, la cámara se suelta cada vez más', a < b && b < c, [a, b, c].map(x => x.toFixed(2) + ' m').join(' · '));
}
console.log('Memoria');
{ // lo que se ejecuta en cada imagen no puede crear objetos, listas ni funciones
  const HOT = [[VehicleFeedbackHub, 'tick update emit pop'], [DynamicChaseCamera, 'update shake'], [ProceduralVehicleAudio, 'update mixLayers tyres axle ground nearest set crack thud blow'], [HapticFeedbackController, 'update'], [ScreenFeedback, 'update'], [BodyLife, 'update'], [WheelSurfaceVFX, 'update wheel scrape'], [FX, 'puff spark kick skid chip update'], [Spring, 'step kick']], MAKES = /\bnew\s|=>|(^|[=(,:?]|return)\s*\[|\.(map|filter|slice|concat|forEach|sort)\(|\(\{|=\s*\{[^}]*\}(?!\s*=)|`/m, found = []; for (const s of ['const a = [1, 2];', 'f({ a: 1 });', 'q = { x: 1 };', 'L.forEach(f)', '(x) => x', 'new V()', 'return [a]']) if (!MAKES.test(s)) found.push('la propia prueba no ve ' + s);
  for (const [C, names] of HOT) for (const k of names.split(' ')) { const src = C.prototype[k]?.toString().replace(/\/\/.*$/gm, ''); if (!src) found.push(`${C.name}.${k} no existe`); else { const m = src.slice(src.indexOf('{') + 1).match(MAKES); if (m) found.push(`${C.name}.${k}: ${src.slice(src.indexOf('{') + 1).substr(Math.max(0, m.index - 20), 60)}`); } } ok('el código de cada imagen no crea objetos, listas ni funciones', !found.length, found.join(' | '));
}
if (!globalThis.gc) console.log('  (se salta: hace falta node --expose-gc)');
else {
  const g = rig(KIT); g.v.place(100, 0, 26); const drive = t => U(t % 3 < 2 ? 1 : 0, t % 3 > 2.4 ? .9 : 0, Math.sin(t * 2) * .7, t % 5 > 4.6); g.go(25, drive); // calienta el compilador
  const measure = fn => { let best = 1e9; for (let r = 0; r < 5; r++) { gc(); const a = process.memoryUsage().heapUsed; for (let i = 0; i < 2000; i++) fn(i); best = Math.min(best, (process.memoryUsage().heapUsed - a) / 2000); } return best; };
  const jig = i => { const s = g.v.sim; s.engine.speed = 300 + 300 * Math.abs(Math.sin(i * .03)); for (let k = 0; k < 4; k++) s.tyres[k].slip = 1.6 + 1.5 * Math.sin(i * .05 + k); }; measure(i => { jig(i); g.hub.tick(H); g.feel(); }); if (process.env.DETALLE) { const { Session } = await import('node:inspector/promises'); const S = new Session(); S.connect(); await S.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true }); for (let i = 0; i < 3000; i++) { jig(i); for (let k = 0; k < 4; k++) g.hub.tick(H); g.feel(); } const { profile } = await S.post('HeapProfiler.stopSampling'), W = {}; (function walk(q) { const f = q.callFrame; W[f.functionName + ':' + f.lineNumber] = (W[f.functionName + ':' + f.lineNumber] || 0) + q.selfSize; q.children.forEach(walk); })(profile.head); console.log(Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `    ${k} ${(v / 3000).toFixed(0)} B`).join('\n')); }
  const base = measure(jig), step = i => { jig(i); g.hub.tick(H); g.hub.tick(H); g.hub.tick(H); g.hub.tick(H); g.feel(); }, all = measure(step) - base; ok('basura por imagen: solo decimales sueltos', all < 3500, `${all.toFixed(0)} bytes; a 60 imágenes, ${(all * 60 / 1024).toFixed(0)} KB por segundo`);
  { const t0 = performance.now(); for (let i = 0; i < 6000; i++) jig(i); const t1 = performance.now(); for (let i = 0; i < 6000; i++) step(i); const us = (performance.now() - t1 - (t1 - t0)) / 6; ok('cuestan menos de 0,4 ms por imagen', us < 400, `${us.toFixed(0)} µs con cuatro ticks de física`); }
  gc(); const m0 = process.memoryUsage().heapUsed; for (let i = 0; i < 20000; i++) step(i); gc(); const kept = (process.memoryUsage().heapUsed - m0) / 1024; ok('tras 20.000 imágenes no queda nada retenido', kept < 64, `${kept.toFixed(0)} KB`);
}
console.log(bad ? `${bad} de ${n} FALLAN` : `${n} pruebas, todas bien`); process.exitCode = bad ? 1 : 0;
