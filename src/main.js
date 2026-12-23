import * as THREE from 'three';
import { Sun, LiveCube, LIVE, fogCode } from './light.js';
import { Post, QUALITY } from './post.js';
import { TEX, loadAssets, loadSky } from './assets.js';
import { makeTrack, trackInfo } from './trackdata.js';
import { buildWorld, SUN } from './world.js';
import { createCar, drawCluster, MODELS } from './cars/car.js';
import { Race, LAPS, LEVELS } from './race.js';
import * as PARTS from './parts.js';
import { JOBS, autoRepair, damageOf, repair } from './workshop.js';
import { Damage, FixedLoop, SIMULATION, ZONE_AT, newVisualState } from '../engine/index.ts';
import { Trophy, POINTS, ROUNDS } from './trophy.js';
import { GuideLine, LINE_MODES } from './line.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { FX } from './fx.js';
import { UI, PALETTE } from './ui.js';
import { Mirrors } from './mirrors.js';
import { turnTyre } from './tyres.js';
import { NATIONS, makeDrivers } from './drivers.js';

const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const wait = () => new Promise(r => setTimeout(r, 20));
const TEST = location.hash.includes('test');
let renderer, scene, cam, comp, mirrors, sun, live, track, world, fx, ui, line; const input = new Input(), sound = new Sound();
const S = { mode: 'load', race: null, camMode: 0, t: 0, orbit: 0.6, orbitV: 0, focus: 'c3', trophy: null, pr: 1, slow: 0, fast: 0, shake: 0, lastLight: 0, green: 0 };
// ---------- configuración: un color por modelo; tú llevas uno y los rivales los demás ----------
const GFX = [['auto', 'Automática'], ['ultra', 'Ultra'], ['alto', 'Alta'], ['medio', 'Media']], IDS = Object.keys(MODELS).filter((m, i, L) => !TEST || !location.hash.includes('solo=') || location.hash.split('solo=')[1].split(',').includes(m)), DEF = { model: 'c3', track: 'autodromo', line: 'off', flag: 'es', level: 'normal', gfx: 'auto', builds: {}, colors: { c3: '#b0060d', p206: '#08090b', fiesta: '#1a4fa8', ibiza: '#e0b008', clio: '#4f9fd0', corsa: '#9ea4aa', polo: '#0f5a34', punto: '#d9560c' } };
let cfg; try { cfg = JSON.parse(localStorage.getItem('juego-carreras')) || null; } catch { } { const o = cfg; cfg = structuredClone(DEF); if (IDS.includes(o?.model)) cfg.model = o.model; if (ROUNDS.includes(o?.track)) cfg.track = o.track; if (LINE_MODES.some(m => m[0] === o?.line)) cfg.line = o.line; if (GFX.some(m => m[0] === o?.gfx)) cfg.gfx = o.gfx; if (NATIONS.includes(o?.flag)) cfg.flag = o.flag; if (LEVELS.some(m => m[0] === o?.level)) cfg.level = o.level; for (const k of IDS) { const c = [o?.colors?.[k]].flat()[0]; if (/^#[0-9a-f]{6}$/i.test(c)) cfg.colors[k] = c; const b = PARTS.cleanBuild(k, o?.builds?.[k]); if (b) cfg.builds[k] = b; } }
const modelOf = i => i ? IDS.filter(m => m !== cfg.model)[i - 1] : cfg.model, SLOTS = IDS.map((_, i) => i);
const colorOf = i => cfg.colors[modelOf(i)]; const save = () => { try { localStorage.setItem('juego-carreras', JSON.stringify(cfg)); } catch { } };
const pool = {}; let cars = [];
function carFor(m) { if (!pool[m]) { const c = pool[m] = createCar(m, cfg.colors[m]); scene.add(c.root); c.root.traverse(o => o.userData.near = true); const b = c.blob = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.75), new THREE.MeshBasicMaterial({ map: world.tex.blob, transparent: true, depthWrite: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); b.rotation.set(-Math.PI / 2, 0, Math.PI / 2); b.position.y = .010; b.renderOrder = 2; c.root.add(b); } pool[m].setColor(cfg.colors[m]); return pool[m]; }
function refreshCars() { for (const k in pool) pool[k].root.visible = false; cars = SLOTS.map(i => carFor(modelOf(i))); for (const k in pool) pool[k].drop = PARTS.dropOf(k, cfg.builds[k]); comp.movers = cars.map(c => c.root); comp.cut(); }

const bar = (p, t) => { if (TEST) console.log(p, performance.now() | 0); $('#bar i').style.width = p + '%'; $('#loadtxt').textContent = t; return wait(); };
// monta el escenario de un circuito y suelta el anterior
async function setWorld(id, a = 12, b = 60) {
  if (world && track.data.id === id) return; await bar(a, 'Construyendo: ' + trackInfo(id).name); const old = world, sky = await loadSky(id); for (const k in pool) pool[k].root.visible = false; track = makeTrack(id); world = buildWorld(track, renderer, sky); scene.add(world.group); world.setQuality(comp.q); const th = world.theme; scene.background = world.sky; scene.fog.color.setRGB(...world.haze, THREE.LinearSRGBColorSpace); scene.fog.density = fogCode(th.fog, SUN); sun.light(th.sunE); comp.sun.copy(SUN); Object.assign(comp.look, LOOK, th.look); comp.cut(); old?.dispose();
  await bar(b, 'Captando reflejos'); const q = track.at(track.len - 40), pm = new THREE.PMREMGenerator(renderer), last = scene.environment; sun.place(q.x, q.y, q.z); sun.refresh(q.x, q.y, q.z); world.skyMat.uniforms.disc.value = 0; const e0 = pm.fromScene(world.skyScene, 0, .1, 200); scene.environment = e0.texture; scene.environmentIntensity = 1; const f = scene.fog.density; scene.fog.density = fogCode(0, SUN); LIVE.uLiveK.value = 0; const env = pm.fromScene(scene, 0, .3, 4000, { position: new THREE.Vector3(q.x, q.y + 1.1, q.z) }); scene.fog.density = f; scene.environment = env.texture; e0.dispose(); last?.dispose(); pm.dispose(); line?.setTrack(track); fx?.clear(); fx?.light(SUN, th.sunE, world.haze);
}
const outlines = {}; const outline = id => outlines[id] ||= (() => { const T = makeTrack(id), X = [...T.x], Z = [...T.z], x0 = Math.min(...X) - 20, z0 = Math.min(...Z) - 20, w = Math.max(...X) + 20 - x0, h = Math.max(...Z) + 20 - z0; return { box: `${x0 | 0} ${z0 | 0} ${w | 0} ${h | 0}`, d: 'M' + X.map((x, i) => i % 6 ? '' : `${x | 0} ${Z[i] | 0}`).filter(Boolean).join('L') + 'Z' }; })();

async function init() {
  await bar(5, 'Preparando gráficos');
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; $('#game').appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', 0); cam = new THREE.PerspectiveCamera(60, 1, 0.12, 6500);
  sun = new Sun(scene, SUN, TEST); comp = new Post(renderer, scene, cam); live = new LiveCube(renderer, scene); await loadAssets();
  await setWorld(cfg.track, 10, 34); fx = new FX(scene, world.tex); fx.light(SUN, world.theme.sunE, world.haze); line = new GuideLine(scene); line.setTrack(track);
  for (const [i, m] of IDS.entries()) { await bar(38 + i * 7, 'Montando los coches: ' + MODELS[m].name); carFor(m); } refreshCars();
  mirrors = new Mirrors(renderer, scene);
  addEventListener('resize', resize); setGfx(cfg.gfx);
  ui = new UI({ cfg, MODELS, stock: id => PARTS.sheetOf(id), spec: id => PARTS.sheetOf(id, cfg.builds[id]), setBuild(m, b) { if (b) cfg.builds[m] = b; else delete cfg.builds[m]; save(); pool[m].drop = PARTS.dropOf(m, b); }, IDS, ROUNDS, POINTS, modelOf, colorOf, LAPS, track: trackInfo, length: id => makeTrack(id).len, outline, setModel(m) { cfg.model = S.focus = m; save(); refreshCars(); }, setColor(m, c) { cfg.colors[m] = c; save(); refreshCars(); }, setTrack(t) { cfg.track = t; save(); }, setLine, setLevel(v) { cfg.level = v; save(); }, GFX, setGfx, cycleLine() { const K = LINE_MODES.map(m => m[0]); setLine(K[(K.indexOf(cfg.line) + 1) % K.length]); }, focus(m) { S.focus = m; }, driver: slot => S.drivers[slot], setFlag(v) { cfg.flag = v; save(); }, startRace() { S.trophy = S.drivers = null; startRace(cfg.track); }, startTrophy() { S.drivers = null; S.trophy = new Trophy(SLOTS); startRace(S.trophy.track); }, resume: () => pause(false), restart: () => startRace(track.data.id), toStandings, toWorkshop, fix, nextRound() { S.trophy.next(); startRace(S.trophy.track); }, menu: toMenu, sound }); setLine(cfg.line);
  const unlock = () => sound.start(); addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  let drag = null; addEventListener('pointerdown', e => { if (e.target.closest?.('.ui')) return; drag = e.clientX; }); addEventListener('pointermove', e => { if (drag !== null) { S.orbitV = 0; S.orbit += (e.clientX - drag) * .006; drag = e.clientX; } }); addEventListener('pointerup', () => drag = null); document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'race' && S.race.state !== 'end') pause(true); });
  await bar(94, 'Calentando motores'); toMenu(); renderer.compile(scene, cam); await wait(); $('#load').classList.add('off'); requestAnimationFrame(loop);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, comp.q.ratio) * S.pr); renderer.setSize(w, h); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
// calidad de imagen: en automático empieza arriba y baja solo lo necesario
const CAMS = [0, 3, 1, 2]; // orden al pulsar el botón: cercana, lejana, capó e interior
const TIERS = ['ultra', 'alto', 'medio'], LOOK = { exposure: 1.12, key: .3, ev: .6, sat: 1.0, con: 1.08, lift: [0, 0, 0], gain: [1, 1, 1], rays: .2 };
function setGfx(v) { cfg.gfx = v; save(); S.pr = 1; S.slow = S.fast = 0; tier(v === 'auto' ? 'ultra' : v); }
function tier(k) { comp.setQuality(k); world?.setQuality?.(QUALITY[k]); sharpness(QUALITY[k].aniso); resize(); }
function sharpness(n) { // nitidez del suelo a lo lejos: cambia el filtrado sin volver a subir las texturas
  const gl = renderer.getContext(), x = gl.getExtension('EXT_texture_filter_anisotropic'); if (!x) return; const top = renderer.capabilities.getMaxAnisotropy();
  for (const t of Object.values(TEX)) { if (!t?.isTexture) continue; const a = t.userData.aniso ??= t.anisotropy, v = Math.min(a, n, top), h = renderer.properties.get(t).__webglTexture; if (t.anisotropy === v) continue; t.anisotropy = v; if (h) { renderer.state.bindTexture(gl.TEXTURE_2D, h); gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, v); } }
}
function setLine(v) { cfg.line = v; save(); $('#p-line').textContent = 'Línea de ayuda: ' + LINE_MODES.find(m => m[0] === v)[1].toLowerCase(); if (v === 'off') line.hide(); }
function toMenu() { S.mode = 'menu'; S.race = S.trophy = null; S.focus = cfg.model; S.ended = 0; S.podium = null; fx.clear(); line.hide(); refreshCars(); cars.forEach(c => { c.setCockpit(false); c.setMirrors(null); c.setDamage(null); c.setLights(0); c.setDirt(0); c.setDriver(false); }); world.lights.forEach(l => l.emissiveIntensity = 0); sound.setMaster(0); input.rumble(0, 0, performance.now()); ui.show('menu'); }
async function startRace(id) {
  if (S.mode === 'load') return; sound.start(); if (track.data.id !== id) { S.mode = 'load'; sound.setMaster(0); line.hide(); $('#load').classList.remove('off'); await setWorld(id, 15, 70); await bar(95, 'A la parrilla'); }
  S.drivers ||= [{ name: 'Tú', short: 'Tú' }, ...makeDrivers(SLOTS.length - 1, Math.random, [cfg.flag])]; S.drivers[0].nat = cfg.flag; // los mismos durante todo el trofeo y al repetir carrera
  refreshCars(); cars.forEach(c => c.setCockpit(false)); fx.clear(); // el jugador sale último; el orden de los rivales cambia un poco en cada carrera
  const mine = cfg.builds[cfg.model], order = [...SLOTS.slice(1).map(s => [s, s + Math.random() * 3]).sort((a, b) => a[1] - b[1]).map(e => e[0]), 0], E = order.map((slot, rank) => ({ model: modelOf(slot), player: slot === 0, rank, slot, build: slot ? PARTS.rivalBuild(modelOf(slot), slot, cfg.model, mine) : mine, damage: S.trophy?.entry(slot).damage })); // en el trofeo se sale con los daños que queden; reiniciar vuelve a este mismo punto
  const R = S.race = new Race(track, E, LAPS, cfg.level); R.cars.forEach((c, i) => { c.slot = E[i].slot; c.car = cars[c.slot]; c.car.dv = NaN; c.car.root.visible = true; c.driver = S.drivers[c.slot]; c.vis = newVisualState(); c.car.setDamage(c.v.sim.damage); c.car.recallAll(); c.car.setLights(1); c.car.setDirt(.08); c.car.setDriver(true); crash(c, c.v.sim.damage); }); S.me = R.cars.find(c => c.player); S.hit0 = 0; line.setCar(S.me.v.p);
  S.loop = new FixedLoop(SIMULATION.tickRate, SIMULATION.maxTicksPerFrame, H => { const me = S.me; R.step(H, input.out); if (me.v.hit > S.hit0 + .04) { sound.hit(me.v.hit); S.bump = Math.max(S.bump || 0, me.v.hit); } S.hit0 = me.v.hit; });
  S.mode = 'race'; S.gx = S.gy = S.gd = 0; S.lastLight = 0; S.green = 0; S.cy = null; R.begin(); S.ended = 0; S.scored = false; S.podium = null; ui.show('hud'); ui.grid(R, track.data.id); ui.toast(S.trophy ? `Carrera ${S.trophy.round + 1} de ${ROUNDS.length}: ${track.data.name}` : track.data.name); sound.setMaster(.9); S.shake = 0; $('#load').classList.add('off');
}
// los que no han llegado puntúan por su puesto en pista
function toStandings() { const T = S.trophy; if (!S.scored) { T.score(S.race.order.map(c => c.slot)); for (const c of S.race.cars) T.entry(c.slot).damage = c.v.sim.damage.save(); S.scored = true; } sound.setMaster(0); input.rumble(0, 0, performance.now()); cars.forEach(c => { c.setDriver(false); c.setLights(0); c.recallAll(); }); S.mode = 'podium'; S.podium = T.last ? T.standings().slice(0, 3).map(e => e.slot) : null; S.orbit = -.5; line.hide(); ui.show('standings'); ui.standings(T, T.last); }
// taller entre carreras: los rivales reparan solos y tú eliges, con tu coche delante
function toWorkshop() { const T = S.trophy; T.table.forEach(e => { if (e.slot) autoRepair(e); }); S.mode = 'workshop'; S.focus = cfg.model; S.orbit = .75; S.orbitV = 0; fx.clear(); const c = cars[0]; c.setCockpit(false); c.setMirrors(null); c.setLights(0); c.setDirt(0); c.setDriver(false); c.setDamage(damageOf(T.entry(0))); c.recallAll(); ui.show('workshop'); ui.workshop(T); }
function fix(part) { if (part === 'tyres') { ui.o.setBuild(cfg.model, turnTyre(cfg.model, cfg.builds[cfg.model], 1)); ui.workshop(S.trophy, true); return; } const e = S.trophy.entry(0); if (repair(e, JOBS.find(j => j.part === part))) { cars[0].setDamage(damageOf(e)); sound.beep(660, .08); } ui.workshop(S.trophy); }
function pause(on) { if (on && S.mode === 'race') { S.mode = 'pause'; ui.show('pause'); sound.setMaster(0); input.rumble(0, 0, performance.now()); } else if (!on && S.mode === 'pause') { S.mode = 'race'; ui.show('hud'); sound.setMaster(.9); } }

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4();
const _qb = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// coloca el modelo con el estado interpolado del motor: raíz pegada al firme, carrocería y ruedas con su suspensión
function poseCar(c, a) {
  const v = c.v, k = c.car, o = v.tf.interpolate(a, c.vis), sim = v.sim, P = o.position, q = v.pr, gx = q.grade * q.tx, gz = q.grade * q.tz; _qb.copy(o.orientation);
  _f.set(1, 0, 0).applyQuaternion(_qb); const th = Math.atan2(_f.z, _f.x), y = q.y + (P.x - v.x) * gx + (P.z - v.z) * gz; _u.set(-gx, 1, -gz).normalize(); _f.set(Math.cos(th), 0, Math.sin(th)); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); _r.crossVectors(_f, _u); _m.makeBasis(_f, _u, _r); _qr.setFromRotationMatrix(_m); k.root.quaternion.copy(_qr); k.root.position.set(P.x, y, P.z);
  _q.copy(_qr).invert(); const ch = k.chassis; ch.quaternion.copy(_q).multiply(_qb); ch.position.set(P.x, P.y, P.z).sub(k.root.position).applyQuaternion(_q); const dy = v.p.drop; ch.position.add(_p.set(0, -v.p.h - dy, 0).applyQuaternion(ch.quaternion));
  k.wheels.forEach((w, i) => { w.pivot.position.set(w.x, k.spec.wheelR - .012 + dy + o.wheelTravel[i], w.z).applyQuaternion(ch.quaternion).add(ch.position); w.pivot.quaternion.copy(ch.quaternion); if (w.front) w.pivot.quaternion.multiply(_y.setFromAxisAngle(_up, -o.steer[i])); k.bend(i, true); k.spin(i, o.wheelAngle[i], sim.wheelSpin[i]); });
  if (k.dv !== sim.damage.version) crash(c, sim.damage); k.shake(S.tm || 0, v.speed);
  k.steer.rotation.z = -v.delta * 7.5; if (k.driver?.visible && (c.player || k.root.position.distanceToSquared(cam.position) < 1600)) { const g = v.gear; if (g !== c.gear0 && c.gear0 > 0 && g > 0) k.driver.shift(); c.gear0 = g; k.driver.pose(k.steer.rotation.z, v.ax, v.ay, v.delta * 5, S.dt || .016); } k.setBrake(v.brk > .05 ? 1 : 0); c.th = th;
}
// lo que se ve saltar en un golpe: compara el daño nuevo con el que ya se veía y lanza restos de cada zona
const wx = new THREE.Vector3(), wv = new THREE.Vector3();
function crash(c, d) {
  const k = c.car, was = c.seen || [], now = Array.from({ length: 10 }, (_, i) => [d.ratio(i), d.ratio(i, 'glass'), d.scrape[i]]); c.seen = now; const off = k.setDamage(d); if (!was.length || S.mode !== 'race') return; const W = c.v.world(), gy = k.root.position.y; wv.set(W[0], 0, W[1]); k.root.updateMatrixWorld(true); const paint = cfg.colors[k.id], tail = i => i > 4 && i < 8, side = i => i === 3 || i === 4 || i > 7;
  const at = (x, y, z) => k.root.localToWorld(wx.set(x, y, z)); now.forEach((q, i) => { const [ax, az] = ZONE_AT[i], o = was[i], dc = q[0] - o[0], pass = t => o[1] < t && q[1] >= t; if (dc < .008 && q[2] - o[2] < .1) return; const P = at(ax * 1.85, .42, az * .80), n = Math.min(26, dc * 90); fx.chip(P, wv, n * .5 + 2, 'black', .045, null, gy); fx.chip(P, wv, n * .6 + (q[2] - o[2]) * 8, 'metal', .016, paint, gy); if (dc > .04) { fx.spark({ x: P.x, y: P.y, z: P.z, gy }, wv, 6 + n); for (let j = 0; j < 2 + dc * 10; j++) fx.puff(P.x, P.y, P.z, W[0] * .3, W[1] * .3, 5, .15); }
    if (!side(i) && pass(.16)) fx.chip(at(ax * 1.85, .66, az * .75), wv, 22, tail(i) ? 'red' : 'lamp', .035, null, gy); if (pass(.5) && (side(i) || i === 6)) fx.chip(i === 6 ? at(-1.55, 1.15, 0) : at(ax * 1.5, 1.12, az * .72), wv, 70, 'glass', .016, null, gy); if (i < 3 && pass(.32)) fx.chip(at(.7, 1.15, az * .5), wv, 14, 'glass', .012, null, gy); });
  for (const p of off) fx.part(k.release(p, scene), wv);
}
const groundY = (x, z) => track.project(x, z).y;
function effects(c, dt, n) { { const v = c.v, k = c.car, w = v.world(); if (v.hit > (c.hit1 || 0) + .015 && v.speed > 5) { k.root.updateMatrixWorld(true); const s = Math.sign(v.hitSide) || 1, P = k.root.localToWorld(wx.set(.6, .38, s * .84)); fx.spark({ x: P.x, y: P.y, z: P.z, gy: k.root.position.y }, wv.set(w[0], 0, w[1]), 4 + v.hit * 22); } c.hit1 = v.hit; fx.kick(k.root.position, { x: w[0], z: w[1] }); if (v.off || v.surf.some(q => q > 1)) k.setDirt(Math.min(.85, k.dirt + dt * v.speed * .006)); else if (k.dirt < .3) k.setDirt(k.dirt + dt * v.speed * .00003); }
  const v = c.v, B = v.sim.body, hot = (1 - v.sim.damage.power) / .42; if (hot > .10 && Math.random() < dt * (6 + 22 * hot)) { const W = v.world(); fx.puff(B.position.x + B.fwd.x * .62 + B.right.x * (Math.random() - .5) * .7, B.position.y + .42, B.position.z + B.fwd.z * .62 + B.right.z * (Math.random() - .5) * .7, W[0] * .72, W[1] * .72, hot > .7 ? 4 : 3, .16 + .30 * hot); } // vapor del radiador y, si está muy mal, humo del motor
  for (let i = 0; i < 4; i++) { const g = v.sim.contacts[i], h = v.sim.hub[i], x = B.position.x + h.x, z = B.position.z + h.z, y = g.height, rx = B.right.x, rz = B.right.z, sl = v.slip[i], sf = v.surf[i], air = v.sim.corners[i].load < 50; const lon = Math.abs(v.sr[i]); if (sf < 2) { const a = air ? 0 : clamp((sl - 1.25) * .55, 0, .6) * clamp(v.speed / 4, lon > .3 ? 1 : 0, 1); fx.skid(n * 4 + i, x, y + .012, z, rx, rz, .17, a); if (a > .22 && Math.random() < dt * 60 * a) fx.puff(x, y + .12, z, v.world()[0] * .1, v.world()[1] * .1, 0, a * .55); } else { fx.last.delete(n * 4 + i); if (v.speed > 5 && Math.random() < dt * v.speed * (sf === 3 ? 1.5 : .6)) fx.puff(x, y + .08, z, v.world()[0] * .35, v.world()[1] * .35, sf === 3 ? 2 : 1, sf === 3 ? .5 : .28); } } }

function camera(dt) {
  const c = S.me, k = c.car, v = c.v, P = k.root.position, th = c.th; S.shake += (clamp(v.hit * 1.2 + (v.off ? .35 * clamp(v.speed / 20, 0, 1) : 0) + (v.surf.includes(1) ? .16 : 0), 0, 1) - S.shake) * Math.min(1, dt * 12); const kv = clamp(v.speed / 44, 0, 1), inC = S.camMode === 2; let fov, n = 0; S.tm = (S.tm || 0) + dt; const sh = S.shake + kv * kv * .10, R = () => { n += 1.7; return (Math.sin(S.tm * 71 + n * 2.1) + Math.sin(S.tm * 113 + n * 5.3)) * .25 * sh; }; // temblor continuo, no ruido suelto
  const kg = Math.min(1, dt * 7); S.gx = (S.gx || 0) + (clamp(v.ax, -11, 7) - (S.gx || 0)) * kg; S.gy = (S.gy || 0) + (clamp(v.ay, -11, 11) - (S.gy || 0)) * kg; S.gd = (S.gd || 0) + (v.delta - (S.gd || 0)) * kg; // inercia suavizada
  S.heave = (S.heave || 0) + (clamp(v.sim.body.velocity.y, -1.5, 1.5) * .05 - (S.heave || 0)) * Math.min(1, dt * 16); // baches y pianos
  if (S.camMode === 0 || S.camMode === 3) { // cercana: baja y pegada al coche; se estira al acelerar, se echa encima al frenar y tarda un poco en seguir el giro
    const near = S.camMode === 0, sp = v.speed, ta = sp > 4 && v.vx > 0 ? th + clamp(Math.atan2(v.vy, Math.max(4, v.vx)), -.7, .7) * .55 : th; if (S.cy === null || S.cy === undefined) { S.cy = ta; S.cd = near ? 4.6 : 5.8; } let d = ta - S.cy; d = Math.atan2(Math.sin(d), Math.cos(d)); S.cy += d * (1 - Math.exp(-dt * (near ? 5.6 : 6.5))); S.cd += ((near ? 4.42 : 5.35) + S.gx * (near ? .10 : .085) + kv * (near ? .30 : .55) - S.cd) * Math.min(1, dt * 5); const D = S.cd, up = cfg.line === 'off' ? 0 : near ? .50 : .62, top = near ? 1.60 : 1.85, low = near ? 1.32 : 1.5, aim = near ? 1.06 : 1.02, cx = P.x - Math.cos(S.cy) * D, cz = P.z - Math.sin(S.cy) * D, gq = track.project(cx, cz, v.pr.i); cam.position.set(cx + R() * .10, Math.max(P.y + top + up - kv * (near ? .12 : .18), gq.y + low + up) + R() * .10 + S.heave, cz + R() * .10); const la = S.cy + clamp(v.r, -1, 1) * .10, rl = S.gy * (near ? .0042 : .0028); cam.up.set(-Math.sin(S.cy) * rl, 1, Math.cos(S.cy) * rl); cam.lookAt(P.x + Math.cos(la) * 3.2, P.y + aim + up * .25 - S.gx * .010, P.z + Math.sin(la) * 3.2); fov = (near ? 55 : 54) + Math.pow(kv, 1.2) * (near ? 25 : 21); cam.near = .12; // mira hacia dentro de la curva y se inclina con el apoyo
  } else {
    k.root.updateMatrixWorld(true); const e = S.camMode === 1 ? [k.spec.bonnetCam[0], k.spec.bonnetCam[1], 0] : k.spec.eye; const o = new THREE.Vector3(e[0] - (S.camMode === 2 ? S.gx * .0060 : 0), e[1] + R() * .02 - S.heave * .35, e[2] + (inC ? -S.gy * .0050 : 0)); const t = new THREE.Vector3(e[0] + 10, e[1] - (inC ? 1.62 : 1.55) + R() * .16, e[2] + S.gd * (inC ? 6.5 : 1.5) + clamp(v.r, -1, 1) * (inC ? 2.2 : .8) + R() * .16); k.chassis.localToWorld(o); k.chassis.localToWorld(t); cam.position.copy(o); cam.up.set(0, 1, 0).applyQuaternion(k.root.quaternion).lerp(new THREE.Vector3(0, 1, 0).applyQuaternion(k.chassis.getWorldQuaternion(new THREE.Quaternion())), .5); cam.lookAt(t); fov = (S.camMode === 2 ? 61 : 58) + Math.pow(kv, 1.25) * (S.camMode === 2 ? 10 : 14); cam.near = .06;
  } cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix();
}
function park(c, q, lat = 0, back = 0, yaw = 0) { // coche quieto sobre la recta
  c.root.visible = true; c.root.position.set(q.x - q.tx * back - q.tz * lat, q.y, q.z - q.tz * back + q.tx * lat); c.root.quaternion.identity(); c.root.rotation.set(0, -Math.atan2(q.tz, q.tx) + yaw, 0); c.chassis.rotation.set(0, 0, 0); c.chassis.position.set(0, -(c.drop || 0), 0); c.setBrake(0); c.setFar(false); c.setMirrors(null); c.interior.visible = true; c.wheels.forEach((w, i) => { w.pivot.rotation.set(0, w.front ? .38 : 0, 0); c.bend(i, false); w.pivot.position.set(w.x, c.spec.wheelR, w.z); c.spin(i, .4, 0); });
}
function showroom(dt) {
  // el coche posa girado para que el sol le dé en el morro y en el costado que se enseña
  const q = track.at(track.len - 40, 1.0), c = pool[S.focus], face = Math.atan2(SUN.z, SUN.x) - .95; for (const k in pool) pool[k].root.visible = false; park(c, q, 0, 0, Math.atan2(q.tz, q.tx) - face); S.orbitV += ((TEST ? 0 : .16) - S.orbitV) * dt; S.orbit += (S.orbitV - input.rx * 2.2) * dt; const a = S.orbit + face, D = 6.3; cam.near = .12; cam.fov = 34; cam.up.set(0, 1, 0); cam.position.set(q.x + Math.cos(a) * D, q.y + 1.35, q.z + Math.sin(a) * D); cam.lookAt(q.x, q.y + .62, q.z); const w = innerWidth, h = innerHeight; if (w > 900) cam.setViewOffset(w, h, -w * .15, 0, w, h); cam.updateProjectionMatrix(); sun.range(30); sun.place(q.x, q.y, q.z); comp.focus = { d: D, range: 3.1, k: 1.15 }; reflect(c, q.x, q.y + .7, q.z);
}
function podium(dt) { // final del trofeo: los tres primeros aparcados en la recta, el campeón delante
  if (!S.podium) return; const q = track.at(track.len - 40, 0), F = q.tx * SUN.x + q.tz * SUN.z < 0 ? -1 : 1; if (F < 0) { q.tx *= -1; q.tz *= -1; } // de cara al sol
  for (const k in pool) pool[k].root.visible = false; S.podium.forEach((s, i) => park(cars[s], q, [0, -2.7, 2.7][i], [0, 2.6, 3.4][i], [0, .16, -.16][i])); S.orbit += dt * .07 - input.rx * dt * 2; const a = .15 + Math.sin(S.orbit) * .75; cam.near = .12; cam.fov = 38; cam.up.set(0, 1, 0); cam.position.set(q.x + F * Math.cos(a) * 11.5, q.y + 2.3, q.z + F * Math.sin(a) * 11.5); cam.lookAt(q.x - 1.2 * F, q.y - 2.25, q.z); cam.updateProjectionMatrix(); sun.range(30); sun.place(q.x, q.y, q.z); comp.focus = { d: 11.5, range: 5.5, k: 1.2 }; reflect(cars[S.podium[0]], q.x, q.y + .7, q.z);
}
// el coche enfocado refleja lo que tiene alrededor en este momento
function reflect(car, x, y, z) { const on = comp.q.live; LIVE.uLiveK.value = on ? 1 : 0; for (const k in pool) pool[k].mine.value = pool[k] === car ? 1 : 0; if (on) pre.push(() => live.update(x, y, z, [car.root, fx.m, fx.chips, ...world.fine, ...cars.filter(c => c !== car && c.root.position.distanceToSquared(car.root.position) > 900).map(c => c.root)])); }
const pre = []; // dibujos previos al fotograma: reflejos en vivo y retrovisores
let lastT = 0;
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.1, (t - lastT) / 1000 || .016); lastT = t; if (!TEST) adapt(dt); frame(dt, t); }
function adapt(dt) { // baja o sube la resolución interna para mantener la fluidez
  if (document.hidden) return; S.slow = dt > .0215 ? S.slow + dt : Math.max(0, S.slow - dt * 2); S.fast = dt < .0125 ? S.fast + dt : 0; if (S.slow > 1.2 && S.pr > .55) { const i = TIERS.indexOf(comp.level); S.slow = 0; S.fast = -20; if (cfg.gfx === 'auto' && i < 2 && S.pr <= [.85, .75][i]) { S.pr = 1; S.fast = -1e9; tier(TIERS[i + 1]); } else { S.pr = Math.max(.55, S.pr - .1); resize(); } } else if (S.fast > 6 && S.pr < 1) { S.pr = Math.min(1, S.pr + .1); S.fast = -20; resize(); }
}
function frame(dt, now) {
  S.dt = dt;  input.poll(dt); const ev = input.ev; if (S.mode === 'load') return; comp.focus = null; if (cam.view && S.mode !== 'menu' && S.mode !== 'workshop') cam.clearViewOffset();
  if (S.mode === 'menu') { ui.pad(!!input.pad); ui.nav(ev); if (S.mode === 'menu') showroom(dt); }
  else if (S.mode === 'workshop') { ui.nav(ev); if (S.mode === 'load') return; if (S.mode === 'workshop') showroom(dt); }
  else if (S.mode === 'podium') { ui.nav(ev); if (S.mode === 'podium') podium(dt); if (S.mode === 'load') return; }
  else if (S.mode === 'pause') { if (ev.pause) pause(false); else ui.nav(ev); }
  else if (S.mode === 'race' && ev.pause && S.race.state !== 'end') pause(true);
  if (S.mode === 'race') {
    const R = S.race, me = S.me; if (ev.cam && !S.ended) { S.camMode = CAMS[(CAMS.indexOf(S.camMode) + 1) % CAMS.length]; S.cy = null; comp.cut(); ui.toast(['Cámara trasera cercana', 'Cámara de capó', 'Cámara interior', 'Cámara trasera lejana'][S.camMode]); }
    S.loop.advance(dt); R.cars.forEach((c, i) => { poseCar(c, S.loop.alpha); effects(c, dt, i); });
    // semáforo
    if (R.lights !== S.lastLight) { if (R.lights > S.lastLight) sound.beep(620, .16); else { sound.beep(1240, .5); S.green = 1.2; } S.lastLight = R.lights; world.lights.forEach((l, i) => l.emissiveIntensity = i < R.lights ? 5 : 0); } S.green = Math.max(0, S.green - dt);
    if (me.newLap) { me.newLap = false; if (!me.done) { ui.toast(me.laps === R.laps - 1 ? 'Última vuelta' : 'Vuelta ' + (me.laps + 1), me.last); sound.beep(980, .1, .15); } }
    if (S.ended) { const c = me; S.endA = (S.endA || 0) + dt * .25; if (S.camMode === 2) me.car.setCockpit(false); const P = c.car.root.position; cam.near = .12; cam.up.set(0, 1, 0); const an = c.th + 2.6 + Math.sin(S.endA) * .5; cam.position.set(P.x + Math.cos(an) * 6, P.y + 1.5, P.z + Math.sin(an) * 6); cam.lookAt(P.x, P.y + .6, P.z); cam.fov = 45; cam.updateProjectionMatrix(); ui.nav(ev); if (S.mode !== 'race') return; S.ended += dt; ui.results(R, S.trophy); }
    else { camera(dt); if (me.done) { S.ended = .001; ui.show('results'); ui.results(R, S.trophy); line.hide(); sound.beep(880, .15); } }
    if (S.mode !== 'race') return; const inC = S.camMode === 2 && !S.ended; me.car.setCockpit(inC); me.car.setDriver(true); $('#hud').classList.toggle('in', inC); R.cars.forEach(c => { const d = c.car.root.position.distanceTo(cam.position); c.car.interior.visible = c.player || d < 11; c.car.setFar(!c.player && d > 15); }); if (!S.ended) line.update(me.v, cfg.line); if (!inC) me.car.setMirrors(null); if (inC) drawCluster(me.car.cluster, me.v.kmh, me.v.rpm, me.v.gear < 0 ? 'R' : String(me.v.gear), me.v.info);
    const cf = new THREE.Vector3(); cam.getWorldDirection(cf); const sr = inC ? 30 : 62, sf = inC ? 24 : 42; sun.range(sr); sun.place(cam.position.x + cf.x * sf, me.car.root.position.y, cam.position.z + cf.z * sf); fx.update(dt, groundY); { const P = me.car.root.position; if (inC) LIVE.uLiveK.value = 0; else reflect(me.car, P.x, P.y + .7, P.z); }
    const rt = new THREE.Vector3().crossVectors(cf, cam.up); sound.update(me.v, R.cars.filter(c => c !== me).map(c => { const d = c.car.root.position.clone().sub(cam.position), l = d.length(); d.normalize(); const w = c.v.world(), m = me.v.world(); return { v: c.v, dist: l, dx: d.dot(rt) * .8, rel: (w[0] - m[0]) * d.x + (w[1] - m[1]) * d.z }; }), S.camMode);
    // vibración
    if (!S.ended) { const v = me.v; let kb = 0, gr = 0, sl = 0, fs = 0; for (let i = 0; i < 4; i++) { if (v.surf[i] === 1) kb += .25; if (v.surf[i] >= 2) gr += .25; sl = Math.max(sl, v.slip[i] - 1.25); if (i < 2) fs = Math.max(fs, v.slip[i]); } const lim = clamp((fs - .75) / .6, 0, 1) * .30, ab = v.abs > .4 && (now / 85 | 0) % 2 ? .42 : 0; /* cosquilleo al llegar al límite de agarre; pulsos de ABS */ const f = clamp(v.speed / 12, 0, 1); const st = Math.max((S.bump || 0) * 1.3, kb * f * .55, gr * f * .5, ab * f, v.shifted > .15 ? .22 : 0), wk = Math.max(clamp(sl * .5, 0, .6) * f, lim * f, kb * f * .6, gr * f * .35, v.shifted > .1 ? .25 : 0, v.rpm > v.info.red ? .18 : 0, (S.bump || 0) * .8); input.rumble(st, wk, now); S.bump = Math.max(0, (S.bump || 0) - dt * 4); }
    ui.hud(R, me, S.green > 0, dt);
  }
  world.update(cam); if (TEST) { renderer.info.autoReset = false; renderer.info.reset(); } if (S.mode === 'race' && S.camMode === 2 && !S.ended) pre.push(() => mirrors.update(S.me.car, cam.aspect, TEST, cars.filter(c => c !== S.me.car))); comp.render(dt, pre.splice(0));
}
window.__game = { S, Damage, tier, pr: (id, b) => PARTS.sheetOf(id, b).pr, world: () => world, sun: () => sun, live: () => live, PMREM: THREE.PMREMGenerator, frame: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(dt, performance.now() + i * 16); }, input, cars: () => cars, cfg: () => cfg, info: () => renderer.info, ui: () => ui, setWorld, start: startRace, sim(sec, ctl) { const R = S.race; for (let i = 0; i < sec * 240; i++) { R.step(1 / 240, typeof ctl === 'function' ? ctl(R, S.me) : ctl || { throttle: 0, brake: 0, steer: 0 }); } }, cam: () => cam, comp: () => comp, scene: () => scene, renderer: () => renderer, track: () => track, sound };
init().catch(e => { console.error(e); $('#load').classList.remove('off'); $('#loadtxt').textContent = 'No se ha podido iniciar el juego: ' + (e?.message || e) + '. Comprueba que el navegador tiene la aceleración por hardware activada.'; });
