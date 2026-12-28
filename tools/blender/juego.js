// Los coches tal como los usa el juego (createCar de car.js), en la escena de pruebas. Con `window.SIN_COCHES3D`, los de siempre.
import './banco.js';
import * as THREE from 'three';
import { loadModel, createCar, fichaOf, drawCluster, fallos, dropModel, ownParts } from '../../src/cars/car.js';
import '../../src/emblemas.js';
import { stockLook } from '../../src/aspecto.js';
import { Mirrors } from '../../src/mirrors.js';
import { Damage } from '../../engine/physics/damage/damage.ts';
import { WATER } from '../../src/agua.js';
const G = {}, giro = new THREE.Group(); giro.rotation.y = -Math.PI / 2; let espejos = null; const cede = () => new Promise(ok => requestAnimationFrame(ok));
Object.assign(window, {
  G, fallos, Damage, drawCluster, ownParts, dropModel, stockLook,
  async carga(id) { const t = performance.now(); await loadModel(id); const m = performance.now(), c = G[id] ??= createCar(id, fichaOf(id).color); return [m - t, performance.now() - m].map(Math.round); },
  /** Pone un coche en escena con un estado como los del juego y espera a que esté entero. */
  async pon(id, o = {}) {
    await carga(id); const c = G[id]; giro.clear(); giro.add(c.root); solo(giro); c.root.visible = true; c.root.position.set(0, 0, 0); c.chassis.position.set(0, 0, 0); c.chassis.rotation.set(0, 0, 0); c.setColor(o.color || fichaOf(id).color); c.setLook(o.look ? { ...stockLook(), ...o.look } : null, o.lienzo || 2048); c.setFar(o.far ?? false); c.setPipe(o.pipe || 0);
    for (let i = 0; i < 900 && c.nuevo && (o.far ?? 0) === 0 && !c.niveles[0]; i++) await cede(); c.setKit(o.garb || 'es'); c.setDriver(!!o.driver); c.setLights(o.lights || 0); c.setBrake(o.brake || 0); c.setReverse(o.reverse || 0); c.setDirt(o.dirt || 0); c.setWet(o.wet ? 1 : 0); WATER.uWet.value = o.wet || 0; WATER.uTm.value = 3;
    c.wheels.forEach((w, i) => { w.pivot.rotation.set(0, w.front ? -(o.steer || 0) : 0, 0); c.bend(i, false); w.pivot.position.set(w.x, c.spec.wheelR, w.z); c.spin(i, 0, 0); for (let k = 1; k < 30 && o.spin; k++) c.spin(i, k * 1.3, o.spin); c.setDiscHeat(i, o.heat || 0); }); c.steer.rotation.z = (o.steer || 0) * 7.5; c.glowNeon(1, .6); c.setFlame(o.flame || 0); c.shakeExhaust(0, 0, 0);
    if (o.damage) { const d = new Damage(); for (const h of o.damage) d.hit(...h); c.setDamage(d); for (let i = 0; i < 600; i++) { await cede(); c.shake(i / 60, 0); if (!c.niveles || i > 90 && c.niveles.every(R => !R?.d?.ocupado)) break; } } else c.setDamage(null);
    c.setCockpit(!!o.cockpit); if (c.driver?.visible) c.driver.pose(c.steer.rotation.z, 0, 0, 0, 1); if (o.cockpit) { drawCluster(c.cluster, 87, 4200, '3'); espejos ??= new Mirrors(r, esc); if (o.espejos !== 0) espejos.update(c, 1.7, true); } else c.setMirrors(null); return c.nuevo ? 'nuevo' : 'antiguo';
  },
  /** Vista del juego: ojo y blanco en los ejes del coche (x delante, z derecha). */
  ojo(id, e, t, fov) { const c = G[id]; c.root.updateMatrixWorld(true); const a = c.chassis.localToWorld(new THREE.Vector3(...e)), b = c.chassis.localToWorld(new THREE.Vector3(...t)); cam.near = .06; const R = foto([a.toArray(), b.toArray(), fov]); cam.near = .05; return R; },
  puesto(id, fov = 62, giro = 0) { const e = G[id].spec.eye; return ojo(id, e, [e[0] + 10, e[1] - 1.62, e[2] + giro], fov); },
});
