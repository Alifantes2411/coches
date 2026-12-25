import * as THREE from 'three';
import { ambient, Sun, LiveCube, LIVE, fogCode } from './light.js';
import { EFFECTS, Post, QUALITY } from './post.js';
import { TEX, loadAssets, loadSky } from './assets.js';
import { TRACK_IDS, WEATHERS, dirtShare, makeTrack, trackInfo } from './trackdata.js';
import { WEATHER } from '../engine/index.ts';
import { themeFor } from './themes.js';
import { dress, loadZone, plainGround, trimZone, zoneSky } from './zonas.js';
import { WATER } from './ground.js';
import { Rain } from './rain.js';
import { buildWorld, SUN } from './world.js';
import { isCity, loadCity, supply } from './ciudad.js';
import { CITY } from './obra.js';
import { createCar, drawCluster, dropModel, isLoaded, loadModel, ownParts } from './cars/car.js';
import { ALL_IDS, COLORS, NAMES, SHOP, brandOf, brands, carsOf, ids, isReal, modelOf as shortName, realOn, useReal } from './catalogo.js';
import { Race, LEVELS, lapsOf } from './race.js';
import * as PARTS from './parts.js';
import { JOBS, autoRepair, damageOf, repair } from './workshop.js';
import { COMPONENTS, Damage, FixedLoop, SIMULATION, ZONE_AT, newVisualState } from '../engine/index.ts';
import { Trophy, POINTS } from './trophy.js';
import { cupOf } from './torneos.js';
import { Pilot, flagReady } from './piloto.js';
import { GuideLine, LINE_MODES } from './line.js';
import { Input } from './input.js';
import { Tuning } from './feel/tuning.js';
import { arcadeFrom, cleanDrive } from './conduccion.js';
import { traitsOf } from './feel/traits.js';
import { VehicleFeedbackHub } from './feel/VehicleFeedbackHub.js';
import { DynamicChaseCamera } from './feel/DynamicChaseCamera.js';
import { ProceduralVehicleAudio } from './feel/ProceduralVehicleAudio.js';
import { WheelSurfaceVFX } from './feel/WheelSurfaceVFX.js';
import { HapticFeedbackController } from './feel/HapticFeedbackController.js';
import { ScreenFeedback } from './feel/ScreenFeedback.js';
import { BodyLife } from './feel/BodyLife.js';
import { FX } from './fx.js';
import { UI, PALETTE, fmt } from './ui.js';
import { Mirrors } from './mirrors.js';
import { Slipstream } from './estela.js';
import { turnTyre, tyreShort } from './tyres.js';
import { card, first, progress } from './carga.js';
import { DualSense } from './feel/DualSense.js';
import { NATIONS, makeDrivers } from './drivers.js';
import * as CAREER from './carrera.js';
import { landOf } from './paises.js';
import { cleanLook, kitOf, rivalLook, stockLook } from './aspecto.js';
import { EYE, Showcase } from './escaparate.js';

const $ = s => document.querySelector(s);
const wait = () => new Promise(r => setTimeout(r, 20));
const TEST = location.hash.includes('test');
const BOARD = ['#ff3b2f', '#f2b81f', '#3f8ef0', '#36b35f', '#e8e8e8', '#b265e0', '#ff8a2a', '#36c8c8', '#f06aa6', '#9aa4ae']; // color de cada piloto en la pantalla gigante
let renderer, scene, cam, comp, mirrors, sun, live, track, world, fx, ui, line, tuning, chase, sound, vfx, haptics, lens, rain, tow, showcase; const input = new Input();
const _cf = new THREE.Vector3(), _rt = new THREE.Vector3(), _d = new THREE.Vector3();
const S = { tm: 0, dt: 1 / 60, rivals: [], mode: 'load', race: null, camMode: 0, t: 0, orbit: 0.6, orbitV: 0, focus: '', trophy: null, pr: 1, slow: 0, fast: 0, lastLight: 0, green: 0 };
// ---------- configuración: un color por modelo; tú llevas uno y los rivales los demás ----------
const GFX = [['auto', 'Automática'], ['ultra', 'Ultra'], ['alto', 'Alta'], ['medio', 'Media'], ['bajo', 'Baja']], SOLO = TEST && location.hash.includes('solo=') ? location.hash.split('solo=')[1].split(',') : null, FIRST = { true: 'c3', false: 'verdial' }, DEF = { model: 'verdial', real: false, other: 'c3', track: 'autodromo', weather: 'despejado', rallyTyres: 'Tire_Rally_Gravel', line: 'off', flag: 'es', level: 'normal', gfx: 'auto', fx: { ...EFFECTS }, builds: {}, looks: {}, colors: { ...COLORS } };
const TYRES = Object.keys(COMPONENTS).filter(k => COMPONENTS[k].slot === 'tyres');
let cfg; try { cfg = JSON.parse(localStorage.getItem('juego-carreras')) || null; } catch { } { const o = cfg; cfg = structuredClone(DEF); cfg.real = SOLO ? isReal(SOLO[0]) : !!o?.real; useReal(cfg.real); if (cfg.real) [cfg.model, cfg.other] = [cfg.other, cfg.model]; for (const m of [o?.model, o?.other]) if (SHOP[m]) cfg[isReal(m) === cfg.real ? 'model' : 'other'] = m; /* lo guardado antes de haber marcas inventadas era de un coche real */ if (SOLO && !SOLO.includes(cfg.model)) cfg.model = SOLO[0]; if (TRACK_IDS.includes(o?.track)) cfg.track = o.track; if (WEATHERS.some(w => w[0] === o?.weather)) cfg.weather = o.weather; if (TYRES.includes(o?.rallyTyres)) cfg.rallyTyres = o.rallyTyres; if (LINE_MODES.some(m => m[0] === o?.line)) cfg.line = o.line; cfg.lastCup = cupOf(o?.lastCup).id; cfg.medals = Object.fromEntries(Object.entries(o?.medals || {}).filter(([k, n]) => cupOf(k).id === k && n >= 1 && n <= 8)); if (GFX.some(m => m[0] === o?.gfx)) cfg.gfx = o.gfx; for (const k in EFFECTS) if (Number.isFinite(o?.fx?.[k])) cfg.fx[k] = Math.max(0, Math.min(1, o.fx[k])); if (NATIONS.includes(o?.flag)) cfg.flag = o.flag; if (LEVELS.some(m => m[0] === o?.level)) cfg.level = o.level; Object.assign(cfg, CAREER.cleanSaves(o)); cfg.rec = CAREER.WORLD.cleanRecords(o?.rec); for (const k of ALL_IDS) { const c = [o?.colors?.[k]].flat()[0]; if (/^#[0-9a-f]{6}$/i.test(c)) cfg.colors[k] = c; const b = PARTS.cleanBuild(k, o?.builds?.[k]); if (b) cfg.builds[k] = b; const l = cleanLook(o?.looks?.[k]); if (l) cfg.looks[k] = l; } cfg.recArc = CAREER.WORLD.cleanRecords(o?.recArc); cfg.drive = cleanDrive(o?.drive); cfg.feelArc = new Tuning(o?.feelArc, 'arcade').save(); cfg.feel = new Tuning(o?.feel).save(); tuning = new Tuning(cfg.drive === 'arcade' ? cfg.feelArc : cfg.feel, cfg.drive); }
sound = new ProceduralVehicleAudio(tuning.v); const ps5 = new DualSense(); haptics = new HapticFeedbackController(input, tuning.v, ps5);
// conducción de ahora: la de Opciones o, en el modo carrera, la que se eligió al crear el piloto. Los ajustes de Sensaciones van con ella
const driveNow = () => S.career && cfg.career.pilot ? cfg.career.drive : cfg.drive, arcade = {}, saveFeel = () => { cfg[tuning.drive === 'arcade' ? 'feelArc' : 'feel'] = tuning.save(); arcadeFrom(tuning.v, arcade); save(); };
function useDrive() { const d = driveNow(); if (tuning.drive !== d) tuning.use(d, d === 'arcade' ? cfg.feelArc : cfg.feel); arcadeFrom(tuning.v, arcade); return d; }
/** Coches que salen ahora: los de marcas reales o los inventados. */
const list = () => SOLO || ids();
const GRID = SOLO ? Math.min(8, SOLO.length) : 8, SLOTS = Array.from({ length: GRID }, (_, i) => i); let field = { key: '', ids: [] }; // ocho en parrilla; los rivales dependen de tu coche y de sus piezas
// de quién se corre: en el modo carrera, tus coches comprados (o lo que estás probando en el taller); fuera de él, el garaje libre de siempre
function V() { const D = S.draft; if (!S.career && !D) return cfg; const C = S.career ? cfg.career : cfg, put = (L, v) => D ? { ...L, [D.id]: v } : L; return { model: C.model || cfg.model, builds: D && 'build' in D ? put(C.builds, D.build) : C.builds, colors: { ...DEF.colors, ...C.colors, ...(D?.color ? { [D.id]: D.color } : {}) }, looks: D && 'look' in D ? put(C.looks, D.look) : C.looks }; }
const lookOf = (slot, m) => !S.career ? slot ? null : V().looks[m] || null : S.guest ? CAREER.WORLD.lookFor(S.guest) : who(slot) ? CAREER.WORLD.lookFor(who(slot)) : slot && S.trophy ? rivalLook(slot) : V().looks[m] || null;
const rivals = () => { const b = V().builds[V().model], key = V().model + JSON.stringify(b || 0); if (field.key !== key) field = { key, ids: PARTS.rivalsFor(list(), V().model, b, GRID - 1, isReal(V().model) || SOLO ? 0 : 18) }; return field.ids; };
const who = i => i && S.trophy?.pilots?.[i] || null; // piloto del modo carrera que lleva cada coche
const modelOf = i => (SHOP[who(i)?.m] ? who(i).m : 0) || (i ? (S.trophy ? S.trophy.models ||= rivals() : rivals())[i - 1] : V().model); // en un torneo no cambian aunque toques tu coche en el taller
const colorOf = i => who(i)?.c || V().colors[modelOf(i)]; const save = () => { try { localStorage.setItem('juego-carreras', JSON.stringify(cfg)); } catch { } };
/** Piezas de un coche tuyo con lo que aporta su carrocería. */
const kitted = (m, b = V().builds[m]) => { const kit = kitOf(V().looks[m]); return kit ? { ...b, kit } : b; };
const pool = {}; let cars = [];
// un coche por modelo y, si en la parrilla se repite, otro más: «clio», «clio~1»…
const modelIn = k => k.split('~')[0], mapsOf = async m => Object.values((await loadModel(m)).B.maps);
/** Descomprime los modelos que falten, tres a la vez. `each(hechos, total)`: para contarlo en la pantalla de carga. */
async function need(L, each) { const q = [...new Set(L)].filter(m => !isLoaded(m)), n = q.length; let k = 0; await Promise.all([0, 1, 2].map(async () => { while (q.length) { await loadModel(q.shift()); await each?.(++k, n); } })); return n; }
/** Enseña un coche en el menú. Si aún no está cargado sigue el de antes hasta que llegue; `S.want` es el último que se ha pedido. */
function look(m) {
  S.want = m; const go = () => { S.focus = m; if (pool[m]) tint(m); else carFor(m); fit(m); clearTimeout(S.ahead); S.ahead = setTimeout(() => ahead(m), 350); }; if (isLoaded(m)) return go(); return need([m]).then(async () => { if (S.want !== m) return; if (S.mode === 'menu') later.push(...(await mapsOf(m)).slice(1)); if (S.want === m) go(); }).catch(e => console.error('coche', m, e));
}
/** Mientras se mira un coche se preparan los de al lado: el siguiente y el anterior de su marca y el primero de las marcas vecinas. */
async function ahead(m) { const L = list(), A = carsOf(brandOf(m)).filter(q => L.includes(q)), B = brands(), b = B.indexOf(brandOf(m)), i = A.indexOf(m), go = [A[i + 1], A.at(i - 1), ...[1, -1].map(d => b < 0 ? null : carsOf(B[(b + d + B.length) % B.length])[0])]; for (const q of go) { if (S.mode !== 'menu' || S.want !== m) return; if (q && !isLoaded(q)) { await need([q]).catch(() => { }); later.push(...await mapsOf(q)); } } tidy(); }
/** Suelta los inventados que hace más que no se miran: entre cien coches, no caben todos en la memoria de la tarjeta. */
const ROOM = 14; function tidy() {
  const keep = new Set([S.focus, S.want, V().model, S.guest?.m, S.draft?.id, ...cars.map(c => modelIn(c.key)), ...(showcase ? [...showcase.queue, showcase.doing].map(q => q?.P.model || q?.P.solo?.split(':')[2]) : [])]), L = [...new Set([...Object.keys(pool).map(modelIn), ...got])].filter(m => !isReal(m) && isLoaded(m)).sort((a, b) => (at[a] || 0) - (at[b] || 0)); let n = L.length; for (const m of L) { if (n <= ROOM) break; if (keep.has(m)) continue; n--;
    for (const k in pool) if (modelIn(k) === m) { const c = pool[k]; scene.remove(c.root); c.blob.geometry.dispose(); c.blob.material.dispose(); c.dispose(); delete pool[k]; } mapsOf(m).then(M => { for (const t of M) { const i = later.indexOf(t); if (i >= 0) later.splice(i, 1); } }); showcase?.forget(m); dropModel(m); got.delete(m); }
}
const at = {}, got = new Set(); let uses = 0;
function carFor(k) { const m = modelIn(k); at[m] = ++uses; got.add(m); if (!pool[k]) { const c = pool[k] = createCar(m, V().colors[m]); c.key = k; scene.add(c.root); c.root.traverse(o => o.userData.near = true); const b = c.blob = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.75), new THREE.MeshBasicMaterial({ map: world.tex.blob, transparent: true, depthWrite: false, opacity: 1, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); b.rotation.set(-Math.PI / 2, 0, Math.PI / 2); b.position.y = .010; b.renderOrder = 2; c.root.add(b); } tint(k); return pool[k]; }
function tint(k, slot = 0) { const m = modelIn(k), c = pool[k]; c.setColor(c.tone = S.guest?.c || (slot ? colorOf(slot) : V().colors[m])); c.setLook(lookOf(slot, m), slot ? 1024 : 2048); }
function fit(k) { const m = modelIn(k), b = S.guest ? CAREER.WORLD.carOf(S.guest).build : V().builds[m]; pool[k].drop = PARTS.dropOf(m, b); pool[k].setPipe(traitsOf(m, b).exhaust); } // altura y escape según las piezas
/** Viste los coches. En el menú basta con el tuyo; `grid`: la parrilla entera, con los modelos ya cargados. */
function refreshCars(grid) { for (const k in pool) pool[k].root.visible = false; const used = {}; if (grid) cars = SLOTS.map(i => { const m = modelOf(i), n = used[m] = (used[m] ?? -1) + 1, k = n ? `${m}~${n}` : m, c = carFor(k); if (i && S.career && S.trophy) tint(k, i); return c; }); else { const m = V().model; cars = isLoaded(m) ? [carFor(m)] : []; if (!cars.length) look(m); } for (const k in pool) fit(k); comp.movers = Object.values(pool).map(c => c.root); comp.cut(); }

const bar = (p, t) => { if (TEST) console.log(p, performance.now() | 0); progress(p, t); return wait(); };
// prepara a la vez todos los materiales de la escena, en la variante con la que se pintan (hacia una textura, no hacia la pantalla)
let probe; function compile() { const tg = renderer.getRenderTarget(); renderer.setRenderTarget(probe ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); const p = renderer.compileAsync(scene, cam); renderer.setRenderTarget(tg); return p; }
// monta el escenario de un circuito y suelta el anterior
async function setWorld(id, sky0 = 'despejado', a = 12, b = 60) {
  if (world && track.data.id === id && S.sky === sky0) return; S.sky = sky0; const W0 = WEATHER[sky0]; await bar(a, 'Construyendo: ' + trackInfo(id).name); const Z = isCity(id) ? (plainGround(), null) : await loadZone(id, !/^(bajo|medio)$/.test(cfg.gfx)).catch(e => { console.error(e); return null; }), TH = dress(themeFor(id, W0), Z); const old = world, sky = await loadSky(TH.skyFile && await zoneSky(TH.skyFile) || TH.sky); for (const k in pool) pool[k].root.visible = false; const kit = isCity(id) ? (await bar(a + 2, 'Levantando la ciudad: ' + trackInfo(id).name), await loadCity(id, cfg.gfx === 'medio' || cfg.gfx === 'bajo' ? 512 : 1024)) : null; track = makeTrack(id); world = buildWorld(track, renderer, sky, TH, kit); if (kit) { CITY.uAmb.value.setRGB(...world.haze, THREE.LinearSRGBColorSpace); } water(W0.wet, W0.wet > .35 ? .7 : 0, 0); scene.add(world.group); world.setQuality(comp.q); const th = world.theme; scene.background = world.sky; scene.fog.color.setRGB(...world.haze, THREE.LinearSRGBColorSpace); scene.fog.density = fogCode(th.fog, SUN); sun.light(th.sunE); comp.sun.copy(SUN); comp.flare = th.night || /nublado|tormenta|noche/.test(TH.sky) ? 0 : Math.min(1, Math.max(...th.sunE) / 5); /* solo deslumbra un sol que se ve */ comp.sky.setRGB(...world.haze, THREE.LinearSRGBColorSpace); Object.assign(comp.look, LOOK, th.look); comp.cut(); old?.dispose(); trimZone(Z);
  await bar(b, 'Captando reflejos'); const q = track.at(track.len - 40), pm = new THREE.PMREMGenerator(renderer), last = scene.environment; sun.place(q.x, q.y, q.z); sun.refresh(q.x, q.y, q.z); world.skyMat.uniforms.disc.value = 0; const e0 = pm.fromScene(world.skyScene, 0, .1, 200); scene.environment = e0.texture; scene.environmentIntensity = TH.shade || 1; const f = scene.fog.density; scene.fog.density = fogCode(0, SUN); LIVE.uLiveK.value = 0; await compile(); const env = ambient(renderer, scene, new THREE.Vector3(q.x, q.y + 1.1, q.z), pm); scene.fog.density = f; scene.environment = env.texture; e0.dispose(); last?.dispose(); pm.dispose(); line?.setTrack(track); fx?.clear(); fx?.light(SUN, th.sunE, world.haze); fx?.soil(th.soil); rain?.light(world.haze);
}
/** Estado del agua que leen todos los suelos. */
function water(wet, film, rain) { WATER.uWet.value = wet; WATER.uFilm.value = film; WATER.uRain.value = rain; }
const outlines = {}; const outline = id => outlines[id] ||= (() => { const T = makeTrack(id), X = [...T.x], Z = [...T.z], x0 = Math.min(...X) - 20, z0 = Math.min(...Z) - 20, w = Math.max(...X) + 20 - x0, h = Math.max(...Z) + 20 - z0; return { box: `${x0 | 0} ${z0 | 0} ${w | 0} ${h | 0}`, d: 'M' + X.map((x, i) => i % 6 ? '' : `${x | 0} ${Z[i] | 0}`).filter(Boolean).join('L') + 'Z' }; })();

async function init() {
  first(outline(cfg.track)); await bar(5, 'Preparando gráficos');
  const ready = loadAssets(), mine = cfg.model; loadModel(mine).catch(() => { }); // tu coche se descomprime mientras se prepara lo demás; el fallo salta al esperarlo. Los otros se cargan cuando hacen falta
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = TEST; /* comprobarlos obliga a esperar a la tarjeta uno a uno */ renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; $('#game').appendChild(renderer.domElement); renderer.domElement.addEventListener('webglcontextrestored', () => location.reload()); // las texturas ya subidas no se guardan en memoria

  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', 0); cam = new THREE.PerspectiveCamera(60, 1, 0.12, 6500);
  sun = new Sun(scene, SUN, TEST); comp = new Post(renderer, scene, cam); comp.fx = cfg.fx; live = new LiveCube(renderer, scene); await ready;
  if (isCity(cfg.track)) try { await supply(); } catch { cfg.track = 'autodromo'; } // sin el archivo de las ciudades, el juego arranca igual
  await setWorld(cfg.track, cfg.weather, 10, 34); fx = new FX(scene, world.tex); comp.haze = fx.m; fx.light(SUN, world.theme.sunE, world.haze); fx.soil(world.theme.soil); rain = new Rain(scene); rain.light(world.haze); tow = new Slipstream(comp); vfx = new WheelSurfaceVFX(fx, tuning.v); chase = new DynamicChaseCamera(cam, tuning.v, groundNear); lens = new ScreenFeedback(comp, tuning.v); line = new GuideLine(scene); line.setTrack(track);
  await bar(70, 'Montando tu coche: ' + NAMES[mine].name); await loadModel(mine); S.focus = S.want = mine; refreshCars();
  mirrors = new Mirrors(renderer, scene); showcase = new Showcase(renderer, ownParts);
  addEventListener('resize', resize); setGfx(cfg.gfx);
  ui = new UI({ cfg, tuning, saveFeel, setDrive(d) { cfg.drive = cleanDrive(d); useDrive(); save(); }, feel: () => ui.feelOver(), who: w => { S.who = w; }, MODELS: NAMES, setReal, brandOf, shortName, brandsNow: () => brands().filter(b => carsOf(b).some(m => list().includes(m))), carsNow: b => carsOf(b).filter(m => list().includes(m)), stock: id => PARTS.sheetOf(id), stockRivals: m => PARTS.stockRivals(m, cfg.builds[m]), where: () => `${track.data.name}, ${WEATHER[S.race.weatherId].name.toLowerCase()}, vuelta ${Math.min(S.race.laps, S.me.laps + 1)} de ${S.race.laps}`, spec: id => PARTS.sheetOf(id, kitted(id)), photo: (canvas, P, id) => { showcase.warm(); if (P.solo?.startsWith('pilot:')) return void flagReady(P.solo.slice(6, 8)).then(() => showcase.ask(canvas, P, id)); const m = P.model || P.solo?.split(':')[2] || (P.solo ? null : id); if (P.slot === 'cartel' && poster(canvas, m) && P.stock) return; if (!m || isLoaded(m)) return showcase.ask(canvas, P, id); need([m]).then(() => { got.add(m); if (canvas.isConnected) showcase.ask(canvas, P, id); }).catch(() => { }); }, poster, sample: id => showcase.has(id), view: V, career: career(), libre: libre(), ping(v) { if (v === null) sound.beep(180, .10); else sound.beep(v ? 880 : 620, v ? .09 : .04, .10); }, setBuild(m, b) { if (b) cfg.builds[m] = b; else delete cfg.builds[m]; save(); if (pool[m]) fit(m); }, get IDS() { return list(); }, TRACK_IDS, WEATHERS, weather: id => WEATHER[id], setWeather(v) { cfg.weather = v; save(); }, rallyBuild: m => PARTS.withTyres(m, cfg.builds[m], cfg.rallyTyres), turnRally(d) { cfg.rallyTyres = PARTS.choices(cfg.model, turnTyre(cfg.model, PARTS.withTyres(cfg.model, cfg.builds[cfg.model], cfg.rallyTyres), d), 'tyres').now; save(); }, ps5, POINTS, modelOf, colorOf, laps: lapsOf, record, fastest: () => S.rec, track: trackInfo, home: landOf, length: id => makeTrack(id).len, outline, setModel(m) { cfg.model = m; save(); refreshCars(); look(m); }, setColor(m, c) { cfg.colors[m] = c; save(); refreshCars(); }, setTrack(t) { cfg.track = t; save(); }, setLine, setLevel(v) { cfg.level = v; save(); }, GFX, EFFECTS, setGfx, setFx, cycleLine() { const K = LINE_MODES.map(m => m[0]); setLine(K[(K.indexOf(cfg.line) + 1) % K.length]); }, focus: m => { look(m); }, driver: slot => S.drivers[slot], setFlag(v) { cfg.flag = v; save(); }, startRace() { mix(); S.trophy = S.drivers = null; startRace(cfg.track, cfg.weather); }, startTrophy(id) { const q = cupOf(id); mix(); cfg.lastCup = q.id; save(); S.drivers = null; S.trophy = new Trophy(SLOTS, q.rounds, undefined, q.kind === 'tierra'); S.trophy.tor = q; round(); }, resume: () => pause(false), restart: () => S.trophy?.tt || startRace(track.data.id, S.race.weatherId), toStandings, toWorkshop, fix, nextRound() { S.trophy.next(); round(); }, menu: toMenu, sound }); setLine(cfg.line);
  const unlock = () => sound.start(); addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  let drag = null; addEventListener('pointerdown', e => { if (e.target.closest?.('.ui')) return; drag = e.clientX; if (S.aim) S.aim = { ...S.aim, free: true }; }); addEventListener('pointermove', e => { if (drag !== null) { S.orbitV = 0; S.orbit += (e.clientX - drag) * .006; drag = e.clientX; } }); addEventListener('pointerup', () => drag = null); document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'race' && S.race.state !== 'end') pause(true); });
  await bar(94, 'Calentando motores'); for (const k in pool) { pool[k].setDriver(true); pool[k].setDriver(false); } posters(); toMenu(); await Promise.all([compile(), comp.warm()]); frame(0, performance.now()); await wait(); $('#load').classList.add('off'); requestAnimationFrame(loop);
}
// carteles del concesionario: vienen hechos (tools/carteles.mjs), así una marca entera se ve al momento
const signs = {}; function posters() { const e = document.querySelector('#carteles'); if (!e) return; const D = JSON.parse(e.textContent); for (const m in D) { signs[m] = new Image(); signs[m].src = 'data:image/webp;base64,' + D[m]; } e.remove(); }
function poster(canvas, m) { const g = signs[m]; if (!g) return false; const put = () => { canvas.width = g.naturalWidth; canvas.height = g.naturalHeight; canvas.getContext('2d').drawImage(g, 0, 0); }; if (g.complete && g.naturalWidth) put(); else g.addEventListener('load', put, { once: true }); return true; }
/** Otros rivales en cada carrera nueva: con cien coches no salen siempre los mismos. */
const mix = () => { if (!isReal(V().model)) { field.key = ''; PARTS.shuffle(); } };
/** Marcas reales o inventadas. Los coches que ya has comprado en el modo carrera siguen siendo tuyos. */
function setReal(on) { cfg.real = !!on; useReal(cfg.real); [cfg.model, cfg.other] = [cfg.other, cfg.model]; CAREER.listSaves(cfg).forEach(C => C && CAREER.switchCars(C)); field.key = ''; ui.stocks = null; ui.view = ui.brand = ui.brandCar = null; ui.filters = null; save(); refreshCars(); look(cfg.model); }
function resize() { const w = innerWidth, h = innerHeight; const out = Math.min(devicePixelRatio, QUALITY.ultra.ratio); if (w !== S.w || h !== S.h || out !== S.out) { S.w = w; S.h = h; S.out = out; renderer.setPixelRatio(out); renderer.setSize(w, h); } /* el lienzo solo cambia con la ventana: tocarlo lo deja en negro hasta el siguiente dibujo. La resolución interna va aparte y se amplía al final */ comp.setPixelRatio(Math.min(devicePixelRatio, comp.q.ratio) * S.pr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
// calidad de imagen: en automático empieza arriba y baja solo lo necesario
const CAMS = [0, 3, 1, 2]; // orden al pulsar el botón: cercana, lejana, capó e interior
const TIERS = ['ultra', 'alto', 'medio', 'bajo'], LOOK = { exposure: 1.12, key: .3, ev: .6, sat: 1.0, con: 1.13, lift: [0, 0, 0], gain: [1, 1, 1], rays: .2 };
function setGfx(v) { cfg.gfx = v; save(); S.pr = 1; S.slow = S.fast = 0; tier(v === 'auto' ? 'ultra' : v); }
function tier(k) { comp.setQuality(k); world?.setQuality?.(QUALITY[k]); sharpness(QUALITY[k].aniso); rain?.setQuality(k); resize(); }
function sharpness(n) { // nitidez del suelo a lo lejos: cambia el filtrado sin volver a subir las texturas
  const gl = renderer.getContext(), x = gl.getExtension('EXT_texture_filter_anisotropic'); if (!x) return; const top = renderer.capabilities.getMaxAnisotropy();
  for (const t of Object.values(TEX)) { if (!t?.isTexture) continue; const a = t.userData.aniso ??= t.anisotropy, v = Math.min(a, n, top), h = renderer.properties.get(t).__webglTexture; if (t.anisotropy === v) continue; t.anisotropy = v; if (h) { renderer.state.bindTexture(gl.TEXTURE_2D, h); gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, v); } }
}
/** Efectos de imagen, uno a uno (post.js, EFFECTS). */
function setFx(k, v) { if (!(k in EFFECTS)) return; cfg.fx[k] = v; save(); comp.cut(); }
function setLine(v) { cfg.line = v; save(); $('#p-line span').textContent = 'Línea de ayuda: ' + LINE_MODES.find(m => m[0] === v)[1].toLowerCase(); if (v === 'off') line.hide(); }
/** Personalizar en el garaje libre: como el taller de tuning del modo carrera, pero gratis y con cualquier coche. */
const libre = () => ({
  wallet: () => ({ free: true, builds: cfg.builds, looks: cfg.looks, colors: cfg.colors, money: Infinity }), fresh: id => ({ id, build: cfg.builds[id], look: { ...stockLook(), ...cfg.looks[id] }, color: cfg.colors[id] }),
  draft(d) { const was = S.draft?.id; S.draft = d; for (const m of new Set([was, d?.id])) if (pool[m]) { tint(m); fit(m); } }, aim: a => ui.o.career.aim(a), 
  pay(id, d) { const look = cleanLook(d.look), b = PARTS.cleanBuild(id, d.build); if (look) cfg.looks[id] = look; else delete cfg.looks[id]; if (b) cfg.builds[id] = b; else delete cfg.builds[id]; cfg.colors[id] = d.color; S.draft = null; save(); refreshCars(); ui.o.ping(true); return true; },
});
/** Lo que la interfaz puede pedir en el modo carrera. */
function career() {
  const C = () => cfg.career, done = () => { save(); refreshCars(); }; return {
    on: () => !!S.career, gp: () => S.trophy?.gp || null, enter(on) { S.career = on; if (!on) { const k = cfg.slot; CAREER.settle(cfg); if (cfg.slot !== k) save(); } useDrive(); S.draft = S.guest = null; refreshCars(); look(V().model); },
    saves: () => CAREER.listSaves(cfg), load(i) { CAREER.pickSave(cfg, i); save(); }, erase(i) { CAREER.dropSave(cfg, i); save(); ui.o.ping(true); },
    sign(p) { const ok = CAREER.signPilot(C(), p, TEST ? 7 : undefined); if (ok) { useDrive(); save(); ui.o.ping(true); } return ok; }, act(id) { const t = CAREER.act(C(), id); if (t) { save(); ui.o.ping(true); } else ui.o.ping(null); return t; }, deal(i) { const ok = CAREER.signDeal(C(), i); if (ok) { save(); ui.o.ping(true); } return ok; }, week() { const r = CAREER.nextWeek(C()); save(); ui.o.ping(true); return r; },
    draft(d) { const was = S.draft?.id; S.draft = d; for (const m of new Set([was, d?.id])) if (pool[m]) { tint(m); fit(m); } }, fresh: id => ({ id, build: C().builds[id], look: { ...stockLook(), ...C().looks[id] }, color: C().colors[id] }),
    buy(id) { const ok = CAREER.buyCar(C(), id, V().colors[id]); S.draft = null; if (ok) { done(); ui.o.ping(true); } return ok; }, sell(id) { const ok = CAREER.sellCar(C(), id); if (ok) { done(); ui.o.ping(true); } return ok; }, use(id) { C().model = id; done(); },
    pay(id, d) { const ok = CAREER.pay(C(), id, d); if (ok) { S.draft = null; done(); ui.o.ping(true); } return ok; }, aim(a) { if (a && !S.aim) showcase.warm(); S.aim = a; }, tyres: id => PARTS.choices(id, C().builds[id], 'tyres').list.filter(p => p === PARTS.choices(id, undefined, 'tyres').now || C().owned[id].includes(p)),
    guest(p) { if (!SHOP[p?.m]) p = null; const k = p?.m || S.guest?.m; S.guest = p; if (p) look(p.m); else if (k && pool[k]) { tint(k); fit(k); } },
    tt: () => S.trophy?.tt || null, service(id, k) { const ok = k ? CAREER.CARE.service(C(), id, k) : CAREER.CARE.serviceAll(C(), id); if (ok) { save(); ui.o.ping(true); } else ui.o.ping(null); return ok; }, license(k) { const ok = CAREER.buyLicense(C(), k); if (ok) { save(); ui.o.ping(true); } else ui.o.ping(null); return ok; },
    start(cup) { // una copa, una carrera suelta, el torneo puntuable de la semana (cup.gp) o la fase de ascenso (cup.tt)
      const gp = cup.gp ? CAREER.enterEvent(C()) : null, tt = cup.tt ? CAREER.enterTrial(C(), cfg.level) : null; if (cup.gp ? !gp : cup.tt ? !tt : !CAREER.enterCup(C(), cup)) { ui.o.ping(null); return; } const pilots = tt ? null : gp ? gp.G[0].filter(Boolean) : CAREER.rivalsOf(C()); save(); S.draft = S.guest = null; S.drivers = null; S.trophy = new Trophy(tt ? [0] : SLOTS, cup.rounds, gp ? CAREER.WORLD.RACE.map((_, i) => CAREER.WORLD.pointsFor(gp.cls, i + 1)) : undefined); if (pilots) S.trophy.pilots = [null, ...pilots]; S.trophy.gp = gp; S.trophy.tt = tt; S.trophy.cup = cup; S.trophy.cls = C().cat; Object.defineProperty(S.trophy.entry(0), 'money', { get: () => C().money, set: v => { C().money = v; save(); } }); round(); },
  };
}
/** Se acabó conducir: silencio, mando quieto y lente limpia. */
function quiet() { sound.setMaster(0); haptics.stop(performance.now()); lens.off(); tow.off(); }
function toMenu() { S.guest = null; S.mode = 'menu'; S.race = S.trophy = null; S.ended = 0; S.podium = null; fx.clear(); line.hide(); rain.off(); refreshCars(); look(V().model); tidy(); Object.values(pool).forEach(c => { c.setCockpit(false); c.setMirrors(null); c.setDamage(null); c.setLights(0); c.setDirt(0); c.setWet(0); c.setDriver(false); calm(c); }); world.lights.forEach(l => l.emissiveIntensity = 0); quiet(); ui.show('menu', S.career ? 'c-hub' : 'home'); }
// lo que se cuenta en la pantalla de carga de una carrera
/** Récord de un circuito: en el modo carrera, el de tu categoría; fuera, el de los CV de tu coche. */
const classNow = () => S.career && C0().pilot ? C0().cat : CAREER.classOf(CAREER.powerOf(V().model, V().builds[V().model])).id, C0 = () => cfg.career, recs = () => S.career ? C0().world?.rec : cfg.drive === 'arcade' ? cfg.recArc : cfg.rec, record = (t, c = classNow()) => CAREER.WORLD.recordOf(recs(), t, c, driveNow() === 'arcade');
/** Apunta las mejores vueltas de la carrera, si alguna es récord. `only`: solo la tuya. */
function lapRecords(only) {
  const id = track.data.id, was = S.rec, tt = S.trophy?.tt, L = S.race.cars.filter(c => c.best && (!only || c.player)); if (S.career && C0().world) CAREER.setLaps(C0(), id, [...L.map(c => ({ p: S.trophy?.pilots?.[c.slot] || 0, t: c.best })), ...(tt && !only ? tt.rivals.map(e => ({ p: e.p, t: e.times[tt.mine.length] })) : [])]);
  else for (const c of L) CAREER.WORLD.setRecord(recs(), id, c.cls, { t: +c.best.toFixed(3), i: c.player ? 0 : -1, n: c.driver.short, c: c.driver.nat, m: c.v.id }, driveNow() === 'arcade');
  const r = record(id); if (r.t < was.t) { S.rec = { ...r, now: true, mine: !r.i }; save(); return S.rec.mine; } return false;
}
function showCard(id, w) { const T = S.trophy, t = trackInfo(id), b = V().builds[V().model]; card({ id, track: t, km: makeTrack(id).len / 1000, laps: lapsOf(id), dirt: t.rally ? dirtShare(id) : 0, weather: WEATHER[w], weatherId: w, outline: outline(id), car: NAMES[V().model].name, tyre: tyreShort(V().model, t.rally ? PARTS.withTyres(V().model, b, cfg.rallyTyres) : b), cup: T && `${T.tt ? T.cup.name + ', contrarreloj' : T.cup?.loose ? T.cup.name : T.cup ? T.cup.name + ', carrera' : T.tor ? `${T.tor.kind === 'pais' ? 'Torneo ' + T.tor.the.slice(10) : T.tor.name}, ${T.rally ? 'tramo' : 'carrera'}` : 'Torneo, carrera'}${T.cup?.loose ? '' : ` ${T.round + 1} de ${T.rounds.length}`}`, rally: t.rally, record: (r => `${fmt(r.t)}, ${r.n}`)(record(id)) }); }
const TT_LAPS = 3; // la primera sale de parado y quedan dos lanzadas
const round = () => startRace(S.trophy.track, S.trophy.weather);
async function startRace(id, weather = 'despejado') {
  if (isCity(id)) try { await supply(); } catch (e) { alert(e.message); return toMenu(); }
  if (S.mode === 'load') return; sound.start(); const L = SLOTS.map(modelOf), fresh = L.filter(m => !isLoaded(m)), move = track.data.id !== id || S.sky !== weather;
  if (move || fresh.length) { S.mode = 'load'; sound.setMaster(0); line.hide(); showCard(id, weather); $('#load').classList.remove('off'); const grid = need(L); grid.catch(() => { }); if (move) await setWorld(id, weather, 15, 60); await bar(78, 'Los coches van a la parrilla'); await grid; }
  const pilot = S.career && cfg.career.pilot, nat = pilot ? pilot.nat : cfg.flag; if (S.trophy?.pilots) S.drivers = S.trophy.pilots.map(p => p && { name: CAREER.WORLD.nameOf(p), short: CAREER.WORLD.shortOf(p), nat: p.n }); S.drivers ||= [null, ...makeDrivers(SLOTS.length - 1, Math.random, [nat])]; S.drivers[0] = pilot ? { name: `${pilot.first} ${pilot.last}`, short: `${pilot.first[0]}. ${pilot.last}`, nat } : { name: 'Tú', short: 'Tú', nat }; // los mismos durante todo el trofeo y al repetir carrera
  refreshCars(true); if (fresh.length) { for (const m of new Set(fresh)) for (const t of await mapsOf(m)) renderer.initTexture(t); await bar(92, 'Calentando motores'); cars.forEach(c => { c.root.visible = true; c.setDriver(true); }); await compile(); } cars.forEach(c => c.setCockpit(false)); fx.clear(); // el jugador sale último, salvo en el modo carrera, donde depende de cuánto haya entrenado; el orden de los rivales cambia un poco en cada carrera
  const rally = trackInfo(id).rally, shod = (m, b, slot) => rally ? PARTS.withTyres(m, b, slot ? 'Tire_Rally_Gravel' : cfg.rallyTyres) : b, mine = V().builds[V().model], order = [...SLOTS.slice(1).map(s => [s, s + Math.random() * 3]).sort((a, b) => a[1] - b[1]).map(e => e[0])]; if (S.trophy?.tt) order.length = 0; /* contra el reloj se corre solo */ order.splice(S.trophy?.cup ? CAREER.gridPlace(cfg.career) - 1 : order.length, 0, 0); const E = order.map((slot, i) => ({ model: modelOf(slot), player: slot === 0, rank: slot && i > order.indexOf(0) ? i - 1 : i, slot, hands: who(slot) ? CAREER.WORLD.handsOf(who(slot), cfg.level) : undefined, build: slot ? shod(modelOf(slot), who(slot) ? CAREER.WORLD.carOf(who(slot)).build : PARTS.rivalBuild(modelOf(slot), slot, V().model, mine), slot) : kitted(V().model, shod(V().model, mine, 0)), damage: S.trophy?.entry(slot).damage })); // en el trofeo se sale con los daños que queden; reiniciar vuelve a este mismo punto
  const R = S.race = new Race(track, E, S.trophy?.tt ? TT_LAPS : undefined, cfg.level, weather, useDrive() === 'arcade' ? arcade : null); rain.set(R.weather); S.rec = { ...record(id), now: false }; R.cars.forEach((c, i) => { c.slot = E[i].slot; c.cls = CAREER.classOf(CAREER.powerOf(c.v.id, E[i].build)).id; c.car = cars[c.slot]; c.car.dv = NaN; c.car.root.visible = true; c.driver = S.drivers[c.slot]; c.car.setKit(c.driver.nat); c.vis = newVisualState(); c.car.setDamage(c.v.sim.damage); c.car.recallAll(); c.car.setLights(world.theme.night ? 2.6 : 1); c.car.setDirt(.08); c.car.setWet(1); c.car.setDriver(true); crash(c, c.v.sim.damage); c.hub = new VehicleFeedbackHub(c.v, traitsOf(c.v.id, E[i].build), R.weather); c.life = new BodyLife(c.car, c.hub, tuning.v); vfx.attach(c, i); c.car.setPipe(c.hub.traits.exhaust); }); S.me = R.cars.find(c => c.player); S.fault = null; S.broke = null; S.care = null; if (S.career && S.trophy?.cup) { const K = CAREER.CARE, G = cfg.career, q = K.condition(G, G.model); S.me.v.power = q.power; S.me.v.stopping = q.stop; S.fault = K.breakdown(G, G.model); S.care = { ...q, due: K.due(G, G.model) }; } line.setCar(S.me.v.p, R.weather);
  chase.attach(S.me.hub); sound.attach(S.me.hub); haptics.attach(S.me.hub); lens.attach(S.me.hub); S.rivals = R.cars.filter(c => c !== S.me).map(c => ({ c, v: c.v, dist: 0, dx: 0, rel: 0 }));
  S.loop = new FixedLoop(SIMULATION.tickRate, SIMULATION.maxTicksPerFrame, H => { R.step(H, input.out); for (let i = 0; i < R.cars.length; i++) R.cars[i].hub.tick(H); });
  S.mode = 'race'; S.lastLight = 0; S.green = 0; R.begin(); S.ended = 0; S.scored = false; S.podium = null; ui.show('hud'); ui.grid(R, track.data.id, S.trophy?.tt); ui.toast(S.trophy?.cup?.loose ? S.trophy.cup.name : S.trophy?.tt ? `Contrarreloj ${S.trophy.round + 1} de 3: cuenta tu mejor vuelta` : S.trophy ? `${S.trophy.rally ? 'Tramo' : 'Carrera'} ${S.trophy.round + 1} de ${S.trophy.rounds.length}: ${track.data.name}` : track.data.name); sound.setMaster(.9); $('#load').classList.add('off');
}
// los que no han llegado puntúan por su puesto en pista
function toStandings() {
  const T = S.trophy, C = cfg.career; if (!S.scored) { if (T.cup && S.career) { if (S.broke) CAREER.CARE.breakPart(C, C.model, S.broke.id); CAREER.CARE.drive(C, C.model, Math.max(0, S.me.v.prog) / 1000, trackInfo(track.data.id).rally ? 1.3 : 1); } for (const c of S.race.cars) T.entry(c.slot).damage = c.v.sim.damage.save();
    if (T.tt) { T.tt.mine.push(S.me.best || S.me.total); if (T.last) { T.tt.out = CAREER.trialDone(C, T.tt, cfg.level); C.races++; } save(); }
    else { T.score(S.race.order.map(c => c.slot)); if (T.cup) { const R = S.race.order.findIndex(c => !c.slot) + 1; T.extra = CAREER.bonus(C, R); T.won = [CAREER.raceDone(C, T.cup, R, cfg.level, T.cls)]; if (T.last && T.gp) T.gp.out = CAREER.eventDone(C, T.gp, T.standings().map(e => ({ p: T.pilots[e.slot] || 0, pts: e.points, places: e.places })), cfg.level); else if (T.last && !T.cup.loose) T.won.push(CAREER.cupDone(C, T.cup, T.standings().findIndex(e => !e.slot) + 1, cfg.level, T.cls)); save(); } else if (T.last && T.tor) { const n = T.standings().findIndex(e => !e.slot) + 1, was = cfg.medals[T.tor.id]; if (!was || n < was) { cfg.medals[T.tor.id] = n; save(); } } } S.scored = true; }
  quiet(); cars.forEach(c => { calm(c); c.setDriver(false); c.setLights(0); c.recallAll(); }); S.mode = 'podium'; rain.off(); S.podium = T.last ? T.standings().slice(0, 3).map(e => e.slot) : null; S.orbit = -.5; line.hide(); ui.show('standings'); ui.standings(T, T.last); }
// taller entre carreras: los rivales reparan solos y tú eliges, con tu coche delante
function toWorkshop() { const T = S.trophy; T.table.forEach(e => { if (e.slot) autoRepair(e); }); S.mode = 'workshop'; S.focus = V().model; S.orbit = .75; S.orbitV = 0; fx.clear(); const c = cars[0]; c.setCockpit(false); c.setMirrors(null); c.setLights(0); c.setDirt(0); c.setWet(0); c.setDriver(false); c.setDamage(damageOf(T.entry(0))); c.recallAll(); ui.show('workshop'); ui.workshop(T); }
function fix(part) { if (part.startsWith('care:')) { const k = part.slice(5); if (CAREER.CARE.service(cfg.career, V().model, k)) { save(); sound.beep(660, .08); } return ui.workshop(S.trophy); } if (part === 'tyres') { if (S.trophy.cup) { const m = V().model, L = ui.o.career.tyres(m), b = cfg.career.builds[m], q = PARTS.withPart(m, b, 'tyres', L[(L.indexOf(PARTS.choices(m, b, 'tyres').now) + 1) % L.length]); if (q) cfg.career.builds[m] = q; else delete cfg.career.builds[m]; save(); fit(m); } else if (S.trophy.rally) ui.o.turnRally(1); else ui.o.setBuild(V().model, turnTyre(V().model, V().builds[V().model], 1)); ui.workshop(S.trophy, true); return; } const e = S.trophy.entry(0); if (repair(e, JOBS.find(j => j.part === part))) { cars[0].setDamage(damageOf(e)); sound.beep(660, .08); } ui.workshop(S.trophy); }
function pause(on) { if (on && S.mode === 'race') { S.mode = 'pause'; ui.show('pause'); sound.setMaster(0); haptics.stop(performance.now()); } else if (!on && S.mode === 'pause') { S.mode = 'race'; ui.show('hud'); sound.setMaster(.9); } }

const calm = c => { c.setFlame(0); c.setReverse(0); c.shakeExhaust(0, 0, 0); for (let i = 0; i < 4; i++) c.setDiscHeat(i, 0); };

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4();
const _qb = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// coloca el modelo con el estado interpolado del motor: raíz pegada al firme, carrocería y ruedas con su suspensión
function poseCar(c, a) {
  const v = c.v, k = c.car, o = v.tf.interpolate(a, c.vis), sim = v.sim, P = o.position, q = v.pr, gx = q.grade * q.tx, gz = q.grade * q.tz; _qb.copy(o.orientation);
  _f.set(1, 0, 0).applyQuaternion(_qb); const th = Math.atan2(_f.z, _f.x), y = q.y + (P.x - v.x) * gx + (P.z - v.z) * gz; _u.set(-gx, 1, -gz).normalize(); _f.set(Math.cos(th), 0, Math.sin(th)); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); _r.crossVectors(_f, _u); _m.makeBasis(_f, _u, _r); _qr.setFromRotationMatrix(_m); k.root.quaternion.copy(_qr); k.root.position.set(P.x, y, P.z);
  _q.copy(_qr).invert(); const ch = k.chassis; ch.quaternion.copy(_q).multiply(_qb); ch.position.set(P.x, P.y, P.z).sub(k.root.position).applyQuaternion(_q); const dy = v.p.drop; ch.position.add(_p.set(0, -v.p.h - dy, 0).applyQuaternion(ch.quaternion));
  k.wheels.forEach((w, i) => { w.pivot.position.set(w.x, k.spec.wheelR - .012 + dy + o.wheelTravel[i], w.z).applyQuaternion(ch.quaternion).add(ch.position); w.pivot.quaternion.copy(ch.quaternion); if (w.front) w.pivot.quaternion.multiply(_y.setFromAxisAngle(_up, -o.steer[i])); k.bend(i, true); k.spin(i, o.wheelAngle[i], sim.wheelSpin[i]); });
  if (k.dv !== sim.damage.version) crash(c, sim.damage); k.shake(S.tm, v.speed);
  c.life.update(S.dt); k.glowNeon(S.tm, v.rpm / v.info.max); // cabeceo, luces, discos y escape
  k.steer.rotation.z = -v.delta * 7.5; if (k.driver?.visible && (c.player || k.root.position.distanceToSquared(cam.position) < 1600)) { const g = v.gear; if (g !== c.gear0 && c.gear0 > 0 && g > 0) k.driver.shift(); c.gear0 = g; k.driver.pose(k.steer.rotation.z, v.ax, v.ay, v.delta * 5, S.dt || .016); } c.th = th;
}
// lo que se ve saltar en un golpe: compara el daño nuevo con el que ya se veía y lanza restos de cada zona
const wx = new THREE.Vector3(), wv = new THREE.Vector3();
function crash(c, d) {
  const k = c.car, was = c.seen || [], now = Array.from({ length: 10 }, (_, i) => [d.ratio(i), d.ratio(i, 'glass'), d.scrape[i]]); c.seen = now; const off = k.setDamage(d); if (!was.length || S.mode !== 'race') return; const W = c.v.world(), gy = k.root.position.y; wv.set(W[0], 0, W[1]); k.root.updateMatrixWorld(true); const paint = k.tone, tail = i => i > 4 && i < 8, side = i => i === 3 || i === 4 || i > 7;
  const at = (x, y, z) => k.root.localToWorld(wx.set(x, y, z)); now.forEach((q, i) => { const [ax, az] = ZONE_AT[i], o = was[i], dc = q[0] - o[0], pass = t => o[1] < t && q[1] >= t; if (dc < .008 && q[2] - o[2] < .1) return; const P = at(ax * 1.85, .42, az * .80), n = Math.min(26, dc * 90); fx.chip(P, wv, n * .5 + 2, 'black', .045, null, gy); fx.chip(P, wv, n * .6 + (q[2] - o[2]) * 8, 'metal', .016, paint, gy); if (dc > .04) { fx.spark(P.x, P.y, P.z, gy, wv.x, wv.z, 6 + n | 0); for (let j = 0; j < 2 + dc * 10; j++) fx.puff(P.x, P.y, P.z, W[0] * .3, W[1] * .3, 5, .15); }
    if (!side(i) && pass(.16)) fx.chip(at(ax * 1.85, .66, az * .75), wv, 22, tail(i) ? 'red' : 'lamp', .035, null, gy); if (pass(.5) && (side(i) || i === 6)) fx.chip(i === 6 ? at(-1.55, 1.15, 0) : at(ax * 1.5, 1.12, az * .72), wv, 70, 'glass', .016, null, gy); if (i < 3 && pass(.32)) fx.chip(at(.7, 1.15, az * .5), wv, 14, 'glass', .012, null, gy); });
  for (const p of off) fx.part(k.release(p, scene), wv);
}
const _pr = {}, groundY = (x, z) => track.project(x, z).y, groundNear = (x, z) => track.project(x, z, S.me.v.pr.i, _pr).y; // la segunda, cerca de tu coche: no busca por todo el circuito ni reserva memoria
function park(c, q, lat = 0, back = 0, yaw = 0) { // coche quieto sobre la recta
  c.root.visible = true; c.root.position.set(q.x - q.tx * back - q.tz * lat, q.y, q.z - q.tz * back + q.tx * lat); c.root.quaternion.identity(); c.root.rotation.set(0, -Math.atan2(q.tz, q.tx) + yaw, 0); c.chassis.rotation.set(0, 0, 0); c.chassis.position.set(0, -(c.drop || 0), 0); c.setBrake(0); c.setFar(false); c.setMirrors(null); c.setReverse(0); c.interior.visible = true; c.wheels.forEach((w, i) => { w.pivot.rotation.set(0, w.front ? .38 : 0, 0); c.bend(i, false); w.pivot.position.set(w.x, c.spec.wheelR, w.z); c.spin(i, .4, 0); });
}
const REST = { d: 6.3, h: 1.35, y: .62, x: 0 };
function showroom(dt) {
  // el coche posa girado para que el sol le dé en el morro y en el costado que se enseña
  const q = track.at(track.len - 40, 1.0), c = pool[S.focus] || carFor(S.focus), face = Math.atan2(SUN.z, SUN.x) - .95; for (const k in pool) pool[k].root.visible = false; park(c, q, 0, 0, Math.atan2(q.tz, q.tx) - face); c.glowNeon(S.tm += dt, .25); if (c.lit !== (S.aim?.lit || 0)) c.setLights(c.lit = S.aim?.lit || 0); S.orbitV += ((TEST || S.aim ? 0 : .16) - S.orbitV) * dt; const V0 = S.aim, k = 1 - Math.exp(-dt * 5), E = S.eye ||= { ...REST }; if (V0 && !V0.free) { S.orbitV = 0; const d = ((V0.a - S.orbit + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; S.orbit += d * k; if (Math.abs(d) < .01 || input.rx) S.aim = { ...V0, free: true }; }
  for (const n of ['d', 'h', 'y', 'x']) E[n] += ((V0 || REST)[n] - E[n]) * k; E.s = (E.s || 0) + ((ui.def?.shop ? 1 : 0) - (E.s || 0)) * k; S.orbit += (S.orbitV - input.rx * 2.2) * dt; const a = S.orbit + face, D = E.d * Math.max(1, 1.62 / cam.aspect), fx0 = Math.cos(-c.root.rotation.y) * E.x * c.spec.axle, fz0 = Math.sin(-c.root.rotation.y) * E.x * c.spec.axle; cam.near = .12; cam.fov = 34; cam.up.set(0, 1, 0); cam.position.set(q.x + fx0 + Math.cos(a) * D, q.y + E.h, q.z + fz0 + Math.sin(a) * D); cam.lookAt(q.x + fx0, q.y + E.y, q.z + fz0); const w = innerWidth, h = innerHeight; if (w > 900) cam.setViewOffset(w, h, -w * (.15 - .02 * E.s), h * .13 * E.s, w, h); cam.updateProjectionMatrix(); sun.range(30); sun.place(q.x, q.y, q.z); comp.focus = { d: D, range: 3.1, k: 1.15 }; reflect(c, q.x, q.y + .7, q.z);
  const who = S.mode === 'menu' && S.who; if (!who) return; const L = who.close, A = face + (L ? .62 : .80), R = c.spec.axle * .5 + (L ? 1.35 : 1.25), px = q.x + Math.cos(A) * R, pz = q.z + Math.sin(A) * R; if (!L) { pilotAt(0, who.nat, who.pose, px, q.y, pz, face + .35); return; } // de cerca: se crea el piloto con el coche detrás
  S.tw = (S.tw || 0) + dt; const b = face + .34 + (S.lean = (S.lean || 0) - input.rx * dt * 1.6) + (TEST ? 0 : Math.sin(S.tw * .35) * .10), d = 3.5 * Math.max(1, 1.62 / cam.aspect); cam.position.set(px + Math.cos(b) * d, q.y + 1.38, pz + Math.sin(b) * d); cam.fov = 32; cam.lookAt(px, q.y + 1.03, pz); cam.updateProjectionMatrix(); comp.focus = { d, range: 1.5, k: 1.1 }; pilotAt(0, who.nat, who.pose, px, q.y, pz, face + .30);
}
// pilotos de pie: el tuyo al crearlo, el rival que se visita y los tres del podio
const crew = []; function pilotAt(i, nat, pose, x, y, z, face) { const p = crew[i] ||= new Pilot(); if (!p.parent) scene.add(p); p.set(nat, pose); p.position.set(x, y, z); p.rotation.y = -face; p.visible = true; return p; }
const crewOff = (n = 0) => { for (let i = n; i < crew.length; i++) if (crew[i]) crew[i].visible = false; };
function podium(dt) { // final del trofeo: los tres primeros aparcados en la recta, el campeón delante
  if (!S.podium) return; const q = track.at(track.len - 40, 0), F = q.tx * SUN.x + q.tz * SUN.z < 0 ? -1 : 1; if (F < 0) { q.tx *= -1; q.tz *= -1; } // de cara al sol
  for (const k in pool) pool[k].root.visible = false; S.podium.forEach((s, i) => park(cars[s], q, [0, -2.7, 2.7][i], [0, 2.6, 3.4][i], [0, .16, -.16][i])); S.orbit += dt * .07 - input.rx * dt * 2; const a = .15 + Math.sin(S.orbit) * .75; cam.near = .12; cam.fov = 38; cam.up.set(0, 1, 0); cam.position.set(q.x + F * Math.cos(a) * 11.5, q.y + 2.3, q.z + F * Math.sin(a) * 11.5); cam.lookAt(q.x - 1.2 * F, q.y - 2.25, q.z); cam.updateProjectionMatrix(); sun.range(30); sun.place(q.x, q.y, q.z); comp.focus = { d: 11.5, range: 5.5, k: 1.2 }; reflect(cars[S.podium[0]], q.x, q.y + .7, q.z);
  const dir = Math.atan2(q.tz, q.tx); S.podium.forEach((s, i) => { const la = [1.15, -1.55, 3.85][i], fr = [2.45, .15, -.60][i]; pilotAt(i, S.drivers[s].nat, ['gana', 'jarras', 'cruzados'][i], q.x + q.tx * fr - q.tz * la, q.y, q.z + q.tz * fr + q.tx * la, dir + [.05, .12, -.10][i]); });
}
// el coche enfocado refleja lo que tiene alrededor en este momento
function reflect(car, x, y, z) { const on = comp.q.live; LIVE.uLiveK.value = on ? 1 : 0; for (const k in pool) pool[k].mine.value = pool[k] === car ? 1 : 0; if (on) pre.push(() => live.update(x, y, z, [car.root, fx.m, fx.chips, ...world.fine, ...cars.filter(c => c !== car && c.root.position.distanceToSquared(car.root.position) > 900).map(c => c.root)])); }
const pre = []; // dibujos previos al fotograma: reflejos en vivo y retrovisores
let lastT = 0;
// los atlas de los demás coches suben a la tarjeta de uno en uno mientras se mira el menú: así la primera salida no da un tirón
const later = []; let upAt = 0; function feed(t) { if (!later.length || S.mode !== 'menu' || t < upAt) return; upAt = t + 200; renderer.initTexture(later.shift()); }
function loop(t) { requestAnimationFrame(loop); feed(t); const dt = Math.min(.1, (t - lastT) / 1000 || .016); lastT = t; if (!TEST) adapt(dt); frame(dt, t); }
function adapt(dt) { // baja o sube la resolución interna para mantener la fluidez
  if (document.hidden || S.swap || S.mode === 'load') return; if (S.mode === 'pause') { S.slow = S.fast = 0; S.calm = 3; return; } if (S.calm > 0) { S.calm -= dt; return; } /* parado no se mide, y al volver se deja un respiro */ S.slow = dt > .0215 ? S.slow + dt : Math.max(0, S.slow - dt * 2); S.fast = dt < .0125 ? S.fast + dt : 0; if (S.slow > 1.2 && S.pr > .55) { const i = TIERS.indexOf(comp.level); S.slow = 0; S.fast = -20; if (cfg.gfx === 'auto' && i < 3 && S.pr <= [.85, .75, .65][i]) { const k = TIERS[i + 1]; S.swap = true; comp.warm(QUALITY[k]).catch(() => { }).then(() => { S.swap = false; if (cfg.gfx !== 'auto') return; S.pr = 1; S.fast = -1e9; tier(k); }); /* los sombreadores del nivel nuevo se preparan antes, sin parar la imagen */ } else { S.pr = Math.max(.55, S.pr - .1); resize(); } } else if (S.fast > 6 && S.pr < 1) { S.pr = Math.min(1, S.pr + .1); S.fast = -20; resize(); }
}
function frame(dt, now) {
  S.dt = dt;  input.poll(dt); const ev = input.ev; if (S.mode === 'load') return; comp.focus = null; if (crew.length) crewOff(S.mode === 'podium' ? 3 : S.mode === 'menu' && S.who ? 1 : 0); if (cam.view && S.mode !== 'menu' && S.mode !== 'workshop') cam.clearViewOffset();
  if (S.mode === 'menu') { ui.pad(!!input.pad); ui.nav(ev); if (S.mode === 'menu') showroom(dt); }
  else if (S.mode === 'workshop') { ui.nav(ev); if (S.mode === 'load') return; if (S.mode === 'workshop') showroom(dt); }
  else if (S.mode === 'podium') { ui.nav(ev); if (S.mode === 'podium') podium(dt); if (S.mode === 'load') return; }
  else if (S.mode === 'pause') { if (ev.pause) pause(false); else ui.nav(ev); }
  else if (S.mode === 'race' && ev.pause && S.race.state !== 'end') pause(true);
  if (S.mode === 'race') {
    const R = S.race, me = S.me; if (ev.cam && !S.ended) { S.camMode = CAMS[(CAMS.indexOf(S.camMode) + 1) % CAMS.length]; chase.reset(); comp.cut(); ui.toast(['Cámara trasera cercana', 'Cámara de capó', 'Cámara interior', 'Cámara trasera lejana'][S.camMode]); }
    S.tm += dt; S.loop.advance(dt); for (let i = 0; i < R.cars.length; i++) { const c = R.cars[i]; c.hub.update(dt); poseCar(c, S.loop.alpha); vfx.update(dt, c, i, cam.position); }
    // semáforo
    if (R.lights !== S.lastLight) { if (R.lights > S.lastLight) sound.beep(620, .16); else { sound.beep(1240, .5); S.green = 1.2; } S.lastLight = R.lights; world.lights.forEach((l, i) => l.emissiveIntensity = i < R.lights ? 5 : 0); } S.green = Math.max(0, S.green - dt);
    if (S.fault && R.state !== 'count' && !me.done && me.v.prog > S.fault.at * R.laps * R.T.len) { const q = S.fault.part; S.broke = q; S.fault = null; S.care.power *= q.fail.power; S.care.stop *= q.fail.stop; me.v.power = S.care.power; me.v.stopping = S.care.stop; ui.toast(q.fail.name); sound.beep(300, .4, .3); } ui.warn(S.care, S.broke); // avería por no pasar la revisión
    if (me.newLap) { me.newLap = false; const star = lapRecords(true); if (!me.done) { const tt = S.trophy?.tt; ui.toast(star ? '¡Récord del circuito!' : tt ? `${CAREER.lapPlace(tt, me.best)}.º de ${tt.rivals.length + 1}` : me.laps === R.laps - 1 ? 'Última vuelta' : 'Vuelta ' + (me.laps + 1), me.last); sound.beep(980, .1, .15); } }
    if (S.ended) { const c = me; S.endA = (S.endA || 0) + dt * .25; if (S.camMode === 2) me.car.setCockpit(false); const P = c.car.root.position; cam.near = .12; cam.up.set(0, 1, 0); const an = c.th + 2.6 + Math.sin(S.endA) * .5; cam.position.set(P.x + Math.cos(an) * 6, P.y + 1.5, P.z + Math.sin(an) * 6); cam.lookAt(P.x, P.y + .6, P.z); cam.fov = 45; cam.updateProjectionMatrix(); ui.nav(ev); if (S.mode !== 'race') return; S.ended += dt; ui.results(R, S.trophy); }
    else { const back = !!input.out.look && !me.done; if (back !== !!S.back) { S.back = back; comp.cut(); } chase.update(dt, S.camMode, me.car, me.th, cfg.line !== 'off', back); if (me.done) { lapRecords(); S.ended = .001; ui.show('results'); ui.results(R, S.trophy); line.hide(); sound.beep(880, .15); } }
    if (S.mode !== 'race') return; const inC = S.camMode === 2 && !S.ended; me.car.setCockpit(inC); me.car.setDriver(true); $('#hud').classList.toggle('in', inC); R.cars.forEach(c => { const d = c.car.root.position.distanceTo(cam.position); c.car.interior.visible = c.player || d < 11; c.car.setFar(!c.player && d > 15); }); if (!S.ended) line.update(me.v, cfg.line); if (!inC) me.car.setMirrors(null); if (inC) drawCluster(me.car.cluster, me.v.kmh, me.v.rpm, me.v.gear < 0 ? 'R' : String(me.v.gear), me.v.info);
    const cf = cam.getWorldDirection(_cf); const sr = inC ? 30 : 62, sf = inC ? 24 : 42; sun.range(sr); sun.place(cam.position.x + cf.x * sf, me.car.root.position.y, cam.position.z + cf.z * sf); fx.update(dt, groundY); { const P = me.car.root.position; if (inC) LIVE.uLiveK.value = 0; else reflect(me.car, P.x, P.y + .7, P.z); }
    if (S.ended) tow.off(); else { cam.updateMatrixWorld(); tow.update(dt, me, R.cars, cam); } // el aire que tiembla detrás del coche de delante
    _rt.crossVectors(cf, cam.up); for (let i = 0; i < S.rivals.length; i++) { const o = S.rivals[i]; _d.copy(o.c.car.root.position).sub(cam.position); o.dist = _d.length(); _d.normalize(); const w = o.v.sim.body.velocity, m = me.v.sim.body.velocity; o.dx = _d.dot(_rt) * .8; o.rel = (w.x - m.x) * _d.x + (w.z - m.z) * _d.z; } // lado, distancia y velocidad con que se acerca cada rival
    sound.update(dt, S.rivals, S.ended ? 0 : S.camMode); if (!S.ended) { haptics.update(dt, now); lens.update(dt); } else if (S.ended < .1) { haptics.stop(now); lens.off(); }
    ui.hud(R, me, S.green > 0, dt, S.trophy?.tt);
    if (world.board && (S.boardT = (S.boardT || 0) - dt) <= 0) { S.boardT = 1; world.board((trackInfo(track.data.id).name || '').toUpperCase(), 'VUELTA ' + Math.min(R.laps, Math.max(1, (R.order[0].laps || 0) + 1)) + '/' + R.laps, R.order.map((c, i) => { const g = R.gap(c), d = S.drivers[c.slot]; return [String(i + 1), (d?.name || 'Tú').toUpperCase(), BOARD[c.slot % BOARD.length], i ? g ? '+' + g.toFixed(1).replace('.', ',') : '' : 'LÍDER']; })); } // la pantalla gigante
  }
  if (S.mode === 'race') { const W = S.race.weather; water(W.wet, W.water / 3, W.rain); fx.windX = W.wind.x * .55; fx.windZ = W.wind.z * .55; fx.wakes = S.race.cars.map(({ v }) => { const V = v.sim.body.velocity, s = Math.hypot(V.x, V.z); return s > 4 && { x: v.x, z: v.z, c: V.x / s, s: V.z / s, v: s }; }).filter(Boolean); WATER.uTm.value = S.tm; if (W.rain !== S.rained) { S.rained = W.rain; scene.fog.density = fogCode(world.theme.fog * (1 + .7 * W.rain), SUN); } rain.update(dt, cam, S.camMode === 2 && !S.ended); comp.drops = W.rain * tuning.v.lensDrops * (S.camMode === 2 && !S.ended ? .55 : 1); } else { S.rained = -1; comp.drops = 0; }
  if (world.beam) { const c = S.mode === 'race' ? S.me.car.root : null; world.beam.intensity = c ? 62 : 0; if (c) { world.beam.position.set(1.9, 1.3, 0).applyQuaternion(c.quaternion).add(c.position); world.beam.target.position.set(26, .1, 0).applyQuaternion(c.quaternion).add(c.position); } } // los faros de tu coche alumbran la calle
  if (S.mode === 'menu' && ui.flat) { pre.length = 0; if (ui.def?.marcas) shopfront(dt); return; } // el mapa del mundo tapa la escena entera
  world.update(cam, S.mode === 'race' && S.camMode === 2 && !S.ended); if (TEST) { renderer.info.autoReset = false; renderer.info.reset(); } if (S.mode === 'race' && S.camMode === 2 && !S.ended) pre.push(() => mirrors.update(S.me.car, cam.aspect, TEST, cars.filter(c => c !== S.me.car))); comp.render(dt, pre.splice(0)); if (S.mode === 'menu' && (ui.def?.shop || ui.def?.fotos)) shopfront(dt);
}
/** Tienda: la muestra que gira en su recuadro y, cada pocos fotogramas, la foto de una tarjeta. */
let beat = 0; function shopfront(dt) {
  const r = ui.solo && $('#ficha .muestra')?.getBoundingClientRect(); if (r) showcase.live(ui.solo, { x: r.left, y: r.top, w: r.width, h: r.height }, dt); if (++beat % 3) return;
  showcase.step(shoot);
}
/** Viste un coche para una foto y lo deja como estaba. */
function shoot(draw, look, color, model, slot) { const c = pool[model] || (isLoaded(model) ? carFor(model) : pool[S.focus]); const seen = c.root.visible; if (!seen) { c.root.visible = true; c.root.position.copy(pool[S.focus].root.position); c.root.rotation.copy(pool[S.focus].root.rotation); c.root.updateMatrixWorld(true); } const hide = scene.children.filter(o => o.visible && !o.isLight && o !== c.root), bg = scene.background; hide.forEach(o => o.visible = false); scene.background = null; c.blob.visible = false; const lit = slot === 'lights' || slot === 'beam'; if (lit) c.setLights(1); try { c.glimpse(look, color, () => draw(c.root, scene, c.spec.axle)); } finally { if (lit) c.setLights(S.aim?.lit || 0); hide.forEach(o => o.visible = true); scene.background = bg; c.blob.visible = true; c.root.visible = seen; } }
window.__game = { S, EYE, need, carFor, shoot, tidy, loaded: () => [...got].filter(isLoaded), ambient, loose: CAREER.loose, show: () => showcase, adapt, Damage, bar, card: showCard, tier, pr: (id, b) => PARTS.sheetOf(id, b).pr, world: () => world, sun: () => sun, live: () => live, PMREM: THREE.PMREMGenerator, frame: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(dt, performance.now() + i * 16); }, input, ps5, rain: () => rain, cars: () => cars, cfg: () => cfg, tuning: () => tuning, chase: () => chase, vfx: () => vfx, fx: () => fx, haptics: () => haptics, info: () => renderer.info, ui: () => ui, setWorld, start: startRace, menu: toMenu, sim(sec, ctl) { const R = S.race; for (let i = 0; i < sec * 240; i++) { R.step(1 / 240, typeof ctl === 'function' ? ctl(R, S.me) : ctl || { throttle: 0, brake: 0, steer: 0 }); } }, cam: () => cam, comp: () => comp, scene: () => scene, renderer: () => renderer, track: () => track, sound };
init().catch(e => { console.error(e); $('#load').classList.remove('off'); $('#loadtxt').textContent = 'No se ha podido iniciar el juego: ' + (e?.message || e) + '. Comprueba que el navegador tiene la aceleración por hardware activada.'; });
