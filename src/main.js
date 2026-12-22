import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { makeTrack } from './trackdata.js';
import { buildWorld, SUN } from './world.js';
import { createCar, drawCluster, MODELS } from './cars/car.js';
import { Race, LAPS } from './race.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { FX } from './fx.js';
import { UI, PALETTE } from './ui.js';
import { Mirrors } from './mirrors.js';

const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const wait = () => new Promise(r => setTimeout(r, 20));
const TEST = location.hash.includes('test');
let renderer, scene, cam, comp, mirrors, sun, track, world, fx, ui, bloom; const input = new Input(), sound = new Sound();
const S = { mode: 'load', race: null, camMode: 0, acc: 0, t: 0, orbit: 0.6, orbitV: 0, focus: 0, pr: 1, slow: 0, fast: 0, shake: 0, lastLight: 0, green: 0 };
// ---------- configuración: 4 coches (tú + 3 rivales) ----------
const IDS = Object.keys(MODELS), DEF = { model: 'c3', colors: { c3: '#b0060d', p206: '#08090b', fiesta: '#1a4fa8', ibiza: '#e0b008' } }; // un color por modelo; los rivales llevan los otros tres
let cfg; try { cfg = JSON.parse(localStorage.getItem('juego-carreras')) || null; } catch { } { const o = cfg; cfg = structuredClone(DEF); if (IDS.includes(o?.model)) cfg.model = o.model; for (const k of IDS) { const c = [o?.colors?.[k]].flat()[0]; if (/^#[0-9a-f]{6}$/i.test(c)) cfg.colors[k] = c; } }
const modelOf = i => i ? IDS.filter(m => m !== cfg.model)[i - 1] : cfg.model;
const colorOf = i => cfg.colors[modelOf(i)]; const save = () => { try { localStorage.setItem('juego-carreras', JSON.stringify(cfg)); } catch { } };
const pool = {}, blobs = []; let cars = [];
function carFor(i) { const m = modelOf(i), k = m; if (!pool[k]) { const c = pool[k] = createCar(m, colorOf(i)); scene.add(c.root); const b = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.75), new THREE.MeshBasicMaterial({ map: world.tex.blob, transparent: true, depthWrite: false, opacity: .72, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); b.rotation.set(-Math.PI / 2, 0, Math.PI / 2); b.position.y = .02; b.renderOrder = 2; c.root.add(b); } pool[k].setColor(colorOf(i)); return pool[k]; }
function refreshCars() { for (const k in pool) pool[k].root.visible = false; cars = [0, 1, 2, 3].map(carFor); }

async function init() {
  const bar = (p, t) => { if (TEST) console.log(p, performance.now() | 0); $('#bar i').style.width = p + '%'; $('#loadtxt').textContent = t; return wait(); };
  await bar(5, 'Preparando gráficos');
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; $('#game').appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#c3d3e4', 0.00034); cam = new THREE.PerspectiveCamera(60, 1, 0.12, 6500);
  await bar(12, 'Trazando el circuito'); track = makeTrack();
  await bar(22, 'Construyendo el autódromo'); world = buildWorld(track, renderer); scene.add(world.group); scene.background = world.sky;
  sun = new THREE.DirectionalLight('#ffecd0', 3.9); sun.castShadow = true; sun.shadow.mapSize.set(TEST ? 2048 : 4096, TEST ? 2048 : 4096); const R = 62; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 420 }); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target);
  await bar(55, 'Captando reflejos');
  { const q = track.at(track.len - 40), pm = new THREE.PMREMGenerator(renderer); placeSun(q.x, q.y, q.z); world.skyMat.uniforms.disc.value = 0; const e0 = pm.fromScene(world.skyScene, 0, .1, 200); scene.environment = e0.texture; scene.environmentIntensity = .85; const f = scene.fog; scene.fog = null; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const env = pm.fromScene(scene, 0, .3, 4000, { position: new THREE.Vector3(q.x, q.y + 1.1, q.z) }); renderer.toneMapping = tm; scene.fog = f; scene.environment = env.texture; }
  await bar(66, 'Montando los coches'); fx = new FX(scene, world.tex); for (let i = 0; i < 4; i++) { await bar(66 + i * 7, 'Montando los coches: ' + MODELS[modelOf(i)].name); carFor(i); } refreshCars();
  comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .5, 1.05); comp.addPass(bloom); comp.addPass(new OutputPass()); mirrors = new Mirrors(renderer, scene);
  addEventListener('resize', resize); resize();
  ui = new UI({ cfg, MODELS, modelOf, colorOf, LAPS, setModel(m) { cfg.model = m; save(); refreshCars(); }, setColor(i, c) { cfg.colors[modelOf(i)] = c; save(); refreshCars(); }, focus(i) { S.focus = i; }, start: startRace, resume: () => pause(false), restart: startRace, menu: toMenu, sound });
  const unlock = () => sound.start(); addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  let drag = null; addEventListener('pointerdown', e => { if (e.target.closest?.('.ui')) return; drag = e.clientX; }); addEventListener('pointermove', e => { if (drag !== null) { S.orbitV = 0; S.orbit += (e.clientX - drag) * .006; drag = e.clientX; } }); addEventListener('pointerup', () => drag = null); document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'race' && S.race.state !== 'end') pause(true); });
  await bar(94, 'Calentando motores'); toMenu(); renderer.compile(scene, cam); await wait(); $('#load').classList.add('off'); requestAnimationFrame(loop);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * S.pr); renderer.setSize(w, h); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
function shadowRange(R) { if (S.shR === R) return; S.shR = R; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = R < 50 ? .012 : .035; }
function placeSun(x, y, z) { // ajusta a la rejilla de la sombra para que no tiemble
  const t = 2 * (S.shR || 62) / sun.shadow.mapSize.x, l = SUN, r = new THREE.Vector3(0, 1, 0).cross(l).normalize(), u = l.clone().cross(r), p = new THREE.Vector3(x, y, z); const a = Math.round(p.dot(r) / t) * t, b = Math.round(p.dot(u) / t) * t, c = p.dot(l); p.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(l, c); sun.target.position.copy(p); sun.position.copy(p).addScaledVector(l, 200); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
}
function toMenu() { S.mode = 'menu'; S.race = null; S.focus = 0; fx.clear(); refreshCars(); cars.forEach(c => { c.setCockpit(false); c.setMirrors(null); }); world.lights.forEach(l => l.emissiveIntensity = 0); sound.setMaster(0); ui.show('menu'); }
function startRace() {
  sound.start(); refreshCars(); cars.forEach(c => c.setCockpit(false)); fx.clear(); const E = []; // el jugador sale último; los rivales delante
  const order = [1, 2, 3, 0]; order.forEach((slot, i) => E.push({ model: modelOf(slot), player: slot === 0, rank: i, slot })); S.race = new Race(track, E); S.race.cars.forEach((c, i) => { c.slot = E[i].slot; c.car = cars[c.slot]; c.car.root.visible = true; c.name = c.player ? 'Tú' : 'Rival ' + c.slot; c.y = 0; c.prev = null; }); S.me = S.race.cars.find(c => c.player); S.mode = 'race'; S.gx = S.gy = S.gd = 0; S.acc = 0; S.lastLight = 0; S.green = 0; S.cy = null; S.race.begin(); S.ended = 0; ui.show('hud'); sound.setMaster(.9); S.shake = 0; S.intro = 0;
}
function pause(on) { if (on && S.mode === 'race') { S.mode = 'pause'; ui.show('pause'); sound.setMaster(0); input.rumble(0, 0, performance.now()); } else if (!on && S.mode === 'pause') { S.mode = 'race'; ui.show('hud'); sound.setMaster(.9); } }

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4();
function poseCar(c, a, dt) { // coloca el modelo 3D según la física
  const v = c.v, p = c.prev || v, x = lerp(p.x, v.x, a), z = lerp(p.z, v.z, a); let dth = v.th - p.th; const th = p.th + dth * a, q = v.pr, gx = q.grade * q.tx, gz = q.grade * q.tz; const k = c.car; let kb = 0; v.surf.forEach(s => { if (s === 1) kb += .012; else if (s >= 2) kb -= .004; }); c.y += (kb - c.y) * Math.min(1, dt * 18);
  const y = q.y + (x - v.x) * gx + (z - v.z) * gz + c.y; _u.set(-gx, 1, -gz).normalize(); _f.set(Math.cos(th), 0, Math.sin(th)); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); _r.crossVectors(_f, _u); _m.makeBasis(_f, _u, _r); k.root.quaternion.setFromRotationMatrix(_m); k.root.position.set(x, y, z);
  k.chassis.rotation.set(-v.roll, 0, v.pitch); k.chassis.position.y = clamp(v.heave, -.05, .05); // la suspensión copia el firme
  k.wheels.forEach((w, i) => { if (w.front) w.pivot.rotation.y = -v.delta; w.spin.rotation.z = -v.rot[i]; w.pivot.position.y = k.spec.wheelR + (v.surf[i] === 1 ? .025 : 0) + v.bz[i] * .7; }); k.steer.rotation.z = -v.delta * 7.5; k.setBrake(v.brk > .05 && !v.hold || v.hold && !c.player ? 1 : v.brk > .05 ? 1 : 0); c.th = th;
}
const WP = (v, i) => { const p = v.p, a = i < 2 ? p.a : p.a - p.L, b = (i % 2 ? 1 : -1) * p.tw / 2, c = Math.cos(v.th), s = Math.sin(v.th); return [v.x + c * a - s * b, v.z + s * a + c * b, -s, c]; };
function effects(c, dt, n) { const v = c.v; for (let i = 0; i < 4; i++) { const [x, z, rx, rz] = WP(v, i), sl = v.slip[i], sf = v.surf[i], y = v.pr.y; const lon = Math.abs(v.sr[i]); if (sf < 2) { const a = clamp((sl - 1.25) * .55, 0, .6) * clamp(v.speed / 4, lon > .3 ? 1 : 0, 1); fx.skid(n * 4 + i, x, y + .012, z, rx, rz, .17, a); if (a > .22 && Math.random() < dt * 60 * a) fx.puff(x, y + .12, z, v.vx * .1 * Math.cos(v.th), v.vx * .1 * Math.sin(v.th), 0, a * .55); } else { fx.last.delete(n * 4 + i); if (v.speed > 5 && Math.random() < dt * v.speed * (sf === 3 ? 1.5 : .6)) fx.puff(x, y + .08, z, v.world()[0] * .35, v.world()[1] * .35, sf === 3 ? 2 : 1, sf === 3 ? .5 : .28); } } }

function camera(dt) {
  const c = S.me, k = c.car, v = c.v, P = k.root.position, th = c.th; S.shake += (clamp(v.hit * 1.2 + (v.off ? .35 * clamp(v.speed / 20, 0, 1) : 0) + (v.surf.includes(1) ? .16 : 0), 0, 1) - S.shake) * Math.min(1, dt * 12); const kv = clamp(v.speed / 44, 0, 1); let fov, n = 0; S.tm = (S.tm || 0) + dt; const sh = S.shake + kv * kv * .10, R = () => { n += 1.7; return (Math.sin(S.tm * 71 + n * 2.1) + Math.sin(S.tm * 113 + n * 5.3)) * .25 * sh; }; // temblor continuo, no ruido suelto
  const kg = Math.min(1, dt * 7); S.gx = (S.gx || 0) + (clamp(v.ax, -11, 7) - (S.gx || 0)) * kg; S.gy = (S.gy || 0) + (clamp(v.ay, -11, 11) - (S.gy || 0)) * kg; S.gd = (S.gd || 0) + (v.delta - (S.gd || 0)) * kg; // inercia suavizada
  if (S.camMode === 0) {
    const sp = v.speed, ta = sp > 4 && v.vx > 0 ? th + clamp(Math.atan2(v.vy, Math.max(4, v.vx)), -.7, .7) * .55 : th; if (S.cy === null || S.cy === undefined) { S.cy = ta; S.cd = 5.8; } let d = ta - S.cy; d = Math.atan2(Math.sin(d), Math.cos(d)); S.cy += d * (1 - Math.exp(-dt * 6.5)); S.cd += (5.35 + S.gx * .085 + kv * .55 - S.cd) * Math.min(1, dt * 5); const D = S.cd, cx = P.x - Math.cos(S.cy) * D, cz = P.z - Math.sin(S.cy) * D, gq = track.project(cx, cz, v.pr.i); cam.position.set(cx + R() * .10, Math.max(P.y + 1.85 - kv * .18, gq.y + 1.5) + R() * .10, cz + R() * .10); const la = S.cy + clamp(v.r, -1, 1) * .10, rl = S.gy * .0028; cam.up.set(-Math.sin(S.cy) * rl, 1, Math.cos(S.cy) * rl); cam.lookAt(P.x + Math.cos(la) * 3.2, P.y + 1.02 - S.gx * .008, P.z + Math.sin(la) * 3.2); fov = 54 + Math.pow(kv, 1.25) * 21; cam.near = .12; // mira hacia dentro de la curva y se inclina con el apoyo
  } else {
    k.root.updateMatrixWorld(true); const e = S.camMode === 1 ? [k.spec.bonnetCam[0], k.spec.bonnetCam[1], 0] : k.spec.eye; const o = new THREE.Vector3(e[0] - (S.camMode === 2 ? S.gx * .0060 : 0), e[1] + R() * .02, e[2] + (S.camMode === 2 ? -S.gy * .0050 : 0)); const t = new THREE.Vector3(e[0] + 10, e[1] - (S.camMode === 2 ? 1.42 : 1.55) + R() * .16, e[2] + S.gd * (S.camMode === 2 ? 4 : 1.5) + clamp(v.r, -1, 1) * (S.camMode === 2 ? 1.5 : .8) + R() * .16); k.chassis.localToWorld(o); k.chassis.localToWorld(t); cam.position.copy(o); cam.up.set(0, 1, 0).applyQuaternion(k.root.quaternion).lerp(new THREE.Vector3(0, 1, 0).applyQuaternion(k.chassis.getWorldQuaternion(new THREE.Quaternion())), .5); cam.lookAt(t); fov = (S.camMode === 2 ? 61 : 58) + Math.pow(kv, 1.25) * (S.camMode === 2 ? 10 : 14); cam.near = .06;
  } cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix();
}
function showroom(dt) {
  const q = track.at(track.len - 40, 1.0), c = cars[S.focus]; cars.forEach((k, i) => k.root.visible = i === S.focus); c.root.position.set(q.x, q.y, q.z); c.root.quaternion.identity(); c.root.rotation.set(0, -Math.atan2(q.tz, q.tx), 0); c.chassis.rotation.set(0, 0, 0); c.chassis.position.y = 0; c.setBrake(0); c.interior.visible = true; c.wheels.forEach((w, i) => { w.pivot.rotation.y = w.front ? .38 : 0; w.pivot.position.y = c.spec.wheelR; }); S.orbitV += ((TEST ? 0 : .16) - S.orbitV) * dt; S.orbit += (S.orbitV - input.rx * 2.2) * dt; const a = S.orbit, D = 6.3; cam.near = .12; cam.fov = 34; cam.up.set(0, 1, 0); cam.position.set(q.x + Math.cos(a) * D, q.y + 1.35, q.z + Math.sin(a) * D); cam.lookAt(q.x, q.y + .62, q.z); const w = innerWidth, h = innerHeight; if (w > 900) cam.setViewOffset(w, h, -w * .15, 0, w, h); cam.updateProjectionMatrix(); shadowRange(30); placeSun(q.x, q.y, q.z);
}
let lastT = 0;
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.1, (t - lastT) / 1000 || .016); lastT = t; if (!TEST) adapt(dt); frame(dt, t); }
function adapt(dt) { // baja o sube la resolución interna para mantener la fluidez
  if (document.hidden) return; S.slow = dt > .0215 ? S.slow + dt : Math.max(0, S.slow - dt * 2); S.fast = dt < .0125 ? S.fast + dt : 0; if (S.slow > 1.2 && S.pr > .55) { S.pr = Math.max(.55, S.pr - .1); S.slow = 0; S.fast = -20; resize(); } else if (S.fast > 6 && S.pr < 1) { S.pr = Math.min(1, S.pr + .1); S.fast = -20; resize(); }
}
function frame(dt, now) {
  input.poll(dt); const ev = input.ev; if (cam.view && S.mode !== 'menu') cam.clearViewOffset();
  if (S.mode === 'menu') { ui.pad(!!input.pad); ui.nav(ev); if (S.mode === 'menu') showroom(dt); }
  else if (S.mode === 'pause') { if (ev.pause) pause(false); else ui.nav(ev); }
  else if (S.mode === 'race' && ev.pause && S.race.state !== 'end') pause(true);
  if (S.mode === 'race') {
    const R = S.race, me = S.me, H = 1 / 240; if (ev.cam && !S.ended) { S.camMode = (S.camMode + 1) % 3; S.cy = null; ui.toast(['Cámara trasera', 'Cámara de capó', 'Cámara interior'][S.camMode]); }
    S.acc += dt; let hit0 = me.v.hit; while (S.acc >= H) { S.acc -= H; for (const c of R.cars) { const p = c.prev ||= {}; p.x = c.v.x; p.z = c.v.z; p.th = c.v.th; } R.step(H, input.out); if (me.v.hit > hit0 + .04) { sound.hit(me.v.hit); S.bump = Math.max(S.bump || 0, me.v.hit); } hit0 = me.v.hit; }
    const a = S.acc / H; R.cars.forEach((c, i) => { poseCar(c, a, dt); effects(c, dt, i); });
    // semáforo
    if (R.lights !== S.lastLight) { if (R.lights > S.lastLight) sound.beep(620, .16); else { sound.beep(1240, .5); S.green = 1.2; } S.lastLight = R.lights; world.lights.forEach((l, i) => l.emissiveIntensity = i < R.lights ? 5 : 0); } S.green = Math.max(0, S.green - dt);
    if (me.newLap) { me.newLap = false; if (!me.done) { ui.toast(me.laps === R.laps - 1 ? 'Última vuelta' : 'Vuelta ' + (me.laps + 1), me.last); sound.beep(980, .1, .15); } }
    if (S.ended) { const c = me; S.endA = (S.endA || 0) + dt * .25; if (S.camMode === 2) me.car.setCockpit(false); const P = c.car.root.position; cam.near = .12; cam.up.set(0, 1, 0); const an = c.th + 2.6 + Math.sin(S.endA) * .5; cam.position.set(P.x + Math.cos(an) * 6, P.y + 1.5, P.z + Math.sin(an) * 6); cam.lookAt(P.x, P.y + .6, P.z); cam.fov = 45; cam.updateProjectionMatrix(); ui.nav(ev); S.ended += dt; ui.results(R); }
    else { camera(dt); if (me.done) { S.ended = .001; ui.show('results'); ui.results(R); sound.beep(880, .15); } }
    if (S.mode !== 'race') return; const inC = S.camMode === 2 && !S.ended; me.car.setCockpit(inC); $('#hud').classList.toggle('in', inC); R.cars.forEach(c => { const d = c.car.root.position.distanceTo(cam.position); c.car.interior.visible = c.player || d < 18; c.car.setFar(!c.player && d > 30); }); if (!inC) me.car.setMirrors(null); if (inC) drawCluster(me.car.cluster, me.v.kmh, me.v.rpm, me.v.gear < 0 ? 'R' : String(me.v.gear));
    const cf = new THREE.Vector3(); cam.getWorldDirection(cf); const sr = inC ? 30 : 62, sf = inC ? 24 : 42; shadowRange(sr); placeSun(cam.position.x + cf.x * sf, me.car.root.position.y, cam.position.z + cf.z * sf); fx.update(dt);
    const rt = new THREE.Vector3().crossVectors(cf, cam.up); sound.update(me.v, R.cars.filter(c => c !== me).map(c => { const d = c.car.root.position.clone().sub(cam.position), l = d.length(); d.normalize(); const w = c.v.world(), m = me.v.world(); return { v: c.v, dist: l, dx: d.dot(rt) * .8, rel: (w[0] - m[0]) * d.x + (w[1] - m[1]) * d.z }; }), S.camMode);
    // vibración
    if (!S.ended) { const v = me.v; let kb = 0, gr = 0, sl = 0, fs = 0; for (let i = 0; i < 4; i++) { if (v.surf[i] === 1) kb += .25; if (v.surf[i] >= 2) gr += .25; sl = Math.max(sl, v.slip[i] - 1.25); if (i < 2) fs = Math.max(fs, v.slip[i]); } const lim = clamp((fs - .75) / .6, 0, 1) * .30, ab = v.abs > .4 && (now / 85 | 0) % 2 ? .42 : 0; /* cosquilleo al llegar al límite de agarre; pulsos de ABS */ const f = clamp(v.speed / 12, 0, 1); const st = Math.max((S.bump || 0) * 1.3, kb * f * .55, gr * f * .5, ab * f, v.shifted > .15 ? .22 : 0), wk = Math.max(clamp(sl * .5, 0, .6) * f, lim * f, kb * f * .6, gr * f * .35, v.shifted > .1 ? .25 : 0, v.rpm > 6250 ? .18 : 0, (S.bump || 0) * .8); input.rumble(st, wk, now); S.bump = Math.max(0, (S.bump || 0) - dt * 4); }
    ui.hud(R, me, S.green > 0, dt);
  }
  world.update(cam); if (TEST) { renderer.info.autoReset = false; renderer.info.reset(); } if (S.mode === 'race' && S.camMode === 2 && !S.ended) mirrors.update(S.me.car, cam.aspect, TEST, cars.filter(c => c !== S.me.car)); comp.render(dt);
}
window.__game = { S, frame: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(dt, performance.now() + i * 16); }, input, cars: () => cars, cfg: () => cfg, info: () => renderer.info, sim(sec, ctl) { const R = S.race; for (let i = 0; i < sec * 240; i++) { for (const c of R.cars) { const p = c.prev ||= {}; p.x = c.v.x; p.z = c.v.z; p.th = c.v.th; } R.step(1 / 240, typeof ctl === 'function' ? ctl(R, S.me) : ctl || { throttle: 0, brake: 0, steer: 0 }); } }, cam: () => cam, comp: () => comp, scene: () => scene, renderer: () => renderer, track: () => track, sound };
init().catch(e => { console.error(e); $('#load').classList.remove('off'); $('#loadtxt').textContent = 'No se ha podido iniciar el juego: ' + (e?.message || e) + '. Comprueba que el navegador tiene la aceleración por hardware activada.'; });
