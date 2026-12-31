// El coche de seguridad que se ve en la pista: un coche blanco con franjas naranjas y barra de luces en el techo, colocado donde dice la dirección de carrera. Solo dibujo: quien decide es src/direccion.js.
import * as THREE from 'three'; import { stockLook } from './aspecto.js';
const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4(), _y = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), BAJA = new THREE.Vector3(0, -1, 0);
export const LIBREA = { ...stockLook(), wrap: 'triple', c1: '#ff7a10', c2: '#111315', c3: '#ff7a10' }, BLANCO = '#f4f4f0';
/** Dónde está el techo: el punto llano más alto encima del habitáculo, sin contar alerones ni antenas. */
function techo(car) {
  const rc = new THREE.Raycaster(), P = []; car.chassis.updateWorldMatrix(true, true); const o = new THREE.Vector3(), inv = car.chassis.matrixWorld.clone().invert(), q = car.chassis.getWorldQuaternion(new THREE.Quaternion());
  for (let x = -.9; x <= .5; x += .1) { o.set(x, 3, .12).applyMatrix4(car.chassis.matrixWorld); rc.set(o, BAJA.clone().applyQuaternion(q)); const h = rc.intersectObject(car.chassis, true).find(h => h.object.isMesh && h.object.visible); if (h) P.push([x, h.point.applyMatrix4(inv).y]); }
  if (!P.length) return { x: -.2, y: 1.42 }; const top = Math.max(...P.map(p => p[1])), L = P.filter(p => p[1] > top - .035); return { x: L.reduce((n, p) => n + p[0], 0) / L.length, y: L.reduce((n, p) => n + p[1], 0) / L.length };
}
export class CocheSeguridad {
  constructor(car) {
    this.car = car; this.viste(); const t = techo(car), G = this.barra = new THREE.Group(), base = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, 1.02), new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .5 })); base.position.y = .035; G.add(base); base.castShadow = true;
    this.L = [-.38, -.13, .13, .38].map(z => { const m = new THREE.MeshStandardMaterial({ color: '#ff9a1e', emissive: '#ff8a10', emissiveIntensity: .2, roughness: .25 }), e = new THREE.Mesh(new THREE.BoxGeometry(.19, .075, .23), m); e.position.set(0, .095, z); G.add(e); return m; }); G.position.set(t.x, t.y - .012, 0); car.chassis.add(G); this.giro = 0; this.t = 0; car.root.visible = false;
  }
  viste() { this.car.setColor(this.car.tone = BLANCO); this.car.setLook(LIBREA, 1024); this.car.setDamage(null); this.car.setDirt(0); }
  /** `q`: lo que dice la dirección de carrera, o nada; `alpha`: qué parte del último paso de la física toca pintar. */
  update(q, T, dt, alpha, ojo, noche) {
    const { car } = this, on = !!q?.dentro; if (on !== car.root.visible) { car.root.visible = on; if (on) { car.setLights(noche ? 2.6 : 1); car.setDriver(true); car.recallAll(); } } if (!on) return; this.t += dt;
    const e = T.at((q.s - q.v * (1 - alpha) / 240 + T.len) % T.len, q.lat), g = T.project(e.x, e.z, e.i), gx = g.grade * g.tx, gz = g.grade * g.tz, giro = clamp((q.giro || 0), -.3, .3), th = Math.atan2(e.tz, e.tx) + giro; _u.set(-gx, 1, -gz).normalize(); _f.set(Math.cos(th), 0, Math.sin(th)); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); _r.crossVectors(_f, _u); _m.makeBasis(_f, _u, _r); car.root.quaternion.setFromRotationMatrix(_m); car.root.position.set(e.x, g.y, e.z); car.chassis.position.set(0, 0, 0); car.chassis.quaternion.identity();
    const R = car.spec.wheelR, a = T.at((q.s + 9) % T.len, 0), curva = Math.atan2(Math.sin(Math.atan2(a.tz, a.tx) - Math.atan2(e.tz, e.tx)), Math.cos(Math.atan2(a.tz, a.tx) - Math.atan2(e.tz, e.tx))) * .3; this.giro += q.v / R * dt; car.wheels.forEach((w, i) => { w.pivot.position.set(w.x, R - .012, w.z); w.pivot.quaternion.identity(); if (w.front) w.pivot.quaternion.multiply(_y.setFromAxisAngle(UP, -curva)); car.spin(i, this.giro, q.v / R); }); car.steer.rotation.z = -curva * 7.5;
    const d = car.root.position.distanceTo(ojo); car.interior.visible = d < 11; car.setFar(d > 15, d); this.L.forEach((m, i) => { m.emissiveIntensity = q.luces && Math.sin(this.t * 17 + (i % 2 ? Math.PI : 0)) > 0 ? 9 : .15; });
  }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
