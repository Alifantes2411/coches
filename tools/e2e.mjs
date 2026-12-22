// Prueba del juego con un mando de PS5 simulado: node tools/e2e.mjs a (menús y mando) | b (carrera completa con gatillos y stick)
import { open } from './play.mjs'; const PART = process.argv[2] || 'a', { b, p } = await open(960, 540); let bad = 0; p.on('pageerror', () => bad++);
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'OK  ' : 'FALLO', n, x); }, E = (f, a) => p.evaluate(f, a);
await E(() => {
  const btn = Array.from({ length: 18 }, () => ({ pressed: false, value: 0 }));
  window.PAD = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', connected: true, mapping: 'standard', buttons: btn, axes: [0, 0, 0, 0], vibrationActuator: { n: 0, max: 0, playEffect(t, o) { this.n++; this.max = Math.max(this.max, o.strongMagnitude, o.weakMagnitude); return Promise.resolve(); } } };
  navigator.getGamepads = () => [PAD, null, null, null]; __game.comp().render = () => { };
  window.press = (...K) => { for (const i of K) { PAD.buttons[i] = { pressed: true, value: 1 }; __game.frame(1); PAD.buttons[i] = { pressed: false, value: 0 }; __game.frame(1); } }; window.hold = (i, v) => { PAD.buttons[i] = { pressed: v > .1, value: v }; }; window.title = () => document.querySelector('#menu h1').textContent;
});
const X = 0, O = 1, TRI = 3, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, OPT = 9, racing = () => p.waitForFunction(() => __game.S.mode === 'race', null, { timeout: 40000, polling: 200 });
if (PART === 'a') {
  ok('menú principal con 4 apartados', await E(() => document.querySelectorAll('#rows .row').length) === 4);
  await E(k => press(...k), [DOWN, DOWN, X]); ok('garaje con el mando', await E(() => title()) === 'Garaje');
  const seen = await E(R => { const S = new Set(); for (let i = 0; i < 8; i++) { S.add(document.querySelector('#carname').textContent); press(R); } return [...S]; }, RIGHT); ok('8 coches en el garaje', seen.length === 8, seen.join(', '));
  await E(k => press(...k), [DOWN, RIGHT]); ok('cambia el color del C3', await E(() => __game.cfg().colors.c3) !== '#b0060d'); await E(k => press(k), LEFT); ok('y vuelve al rojo', await E(() => __game.cfg().colors.c3) === '#b0060d');
  await E(k => press(...k), [UP, RIGHT, RIGHT, RIGHT, RIGHT, DOWN, DOWN, X]); ok('elige el Clio', await E(() => __game.cfg().model) === 'clio');
  await E(k => press(...k), [O, DOWN, X]); ok('opciones', await E(() => title()) === 'Opciones'); const modes = await E(R => { const S = new Set(); for (let i = 0; i < 3; i++) { S.add(__game.cfg().line); press(R); } return [...S]; }, RIGHT); ok('línea de ayuda: 3 modos', modes.sort().join() === 'brake,full,off', modes.join());
  await E(k => press(...k), [O]); await E(() => __game.ui().open('trophy')); await E(k => press(k), X); await racing(); ok('empieza el trofeo en el autódromo', await E(() => __game.S.trophy?.round === 0 && __game.track().data.id === 'autodromo'));
  ok('8 coches distintos', await E(() => new Set(__game.S.race.cars.map(c => c.v.id)).size) === 8);
  await E(() => { hold(7, 1); __game.frame(60); }); ok('retenido en el semáforo', await E(() => Math.abs(__game.S.me.v.vx)) < .05); await E(() => __game.frame(60 * 9)); const s1 = await E(() => __game.S.me.v.kmh); ok('acelera con R2', s1 > 35, s1.toFixed(0) + ' km/h');
  const w = await E(() => { const W = __game.S.me.car.wheels, a = W.map(w => w.va); __game.frame(1); return W.map((w, i) => w.va - a[i]); }); ok('las 4 ruedas giran hacia delante', w.every(q => q > .01), w.map(q => q.toFixed(3)).join());
  const st = await E(() => { const W = __game.S.me.car.wheels, q = () => W.map(w => w.pivot.quaternion.angleTo(__game.S.me.car.chassis.quaternion)); PAD.axes[0] = .8; __game.frame(20); const r = q(); PAD.axes[0] = 0; __game.frame(20); return r; }); ok('giran las ruedas de delante y no las de atrás', st[0] > .02 && st[1] > .02 && st[2] < .001 && st[3] < .001, st.map(q => q.toFixed(3)).join());
  await E(() => { hold(7, .4); __game.frame(2); }); ok('gatillo progresivo', Math.abs(await E(() => __game.S.me.v.thr) - .4) < .02);
  for (const [n, m] of [['capó', 1], ['interior', 2], ['trasera', 0]]) { await E(k => press(k), TRI); ok('cámara ' + n, await E(() => __game.S.camMode) === m); }
  await E(k => press(k), OPT); ok('pausa con Options', await E(() => __game.S.mode) === 'pause'); const l0 = await E(() => __game.cfg().line); await E(k => press(...k), [DOWN, X]); ok('línea de ayuda desde la pausa', await E(() => __game.cfg().line) !== l0); await E(() => { window.t0 = __game.S.race.t; __game.frame(30); }); ok('la pausa detiene el tiempo', await E(() => __game.S.race.t === t0)); await E(k => press(...k), [UP, X]); ok('continuar', await E(() => __game.S.mode) === 'race');
  await E(() => { __game.cfg().line = 'full'; __game.frame(1); }); ok('sin NaN', await E(() => __game.cars().every(c => isFinite(c.root.position.x + c.chassis.position.y))));
} else {
  await E(id => { __game.cfg().track = id; __game.ui().open('race'); }, process.argv[3] || 'autodromo'); await E(k => press(k), X); await racing();
  await E(() => { window.drive = sec => { const R = __game.S.race, me = __game.S.me; let st = 0; for (let f = 0; f < sec * 60 && !me.done; f++) { const c = R.drive(me, 1 / 60), want = Math.max(-1, Math.min(1, c.delta / me.v.steerLimit() * 1.1 + Math.sin(f * .07) * .05)); st += (want - st) * .22; PAD.axes[0] = Math.sign(st) * (Math.pow(Math.abs(st), 1 / 1.6) * .93 + .07); hold(7, c.throttle); hold(6, c.brake); window.offT = (window.offT || 0) + (me.v.off ? 1 / 60 : 0); __game.frame(1); } }; });
  const t0 = Date.now(); while (!(await E(() => __game.S.me.done)) && Date.now() - t0 < 75000) await E(() => drive(10)); ok('completa 3 vueltas con stick y gatillos', await E(() => __game.S.me.laps) === 3, await E(() => JSON.stringify({ vueltas: __game.S.me.times.map(t => +t.toFixed(2)), pos: __game.S.me.pos, fuera: +offT.toFixed(1) })));
  ok('vibración usada', await E(() => PAD.vibrationActuator.n) > 5); await E(() => { hold(7, 0); hold(6, 0); PAD.axes[0] = 0; __game.frame(60); }); ok('muestra resultados', await E(() => !document.querySelector('#results').classList.contains('off')), await E(() => document.querySelector('#rtitle').textContent)); await E(() => __game.frame(60 * 25)); ok('terminan los 8', await E(() => __game.S.race.cars.every(c => c.done)));
  await E(k => press(...k), [RIGHT, X]); ok('volver al menú', await E(() => __game.S.mode) === 'menu');
}
console.log(bad ? bad + ' FALLOS' : 'TODO OK'); await b.close();
