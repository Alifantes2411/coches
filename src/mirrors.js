// Retrovisores: cada espejo muestra lo que ve una cámara que mira hacia atrás desde su sitio.
import * as THREE from 'three';
import { CAPA_TAPADO } from './oculta.js'; import { pilotoLejos } from './lejos.js'; import { rajado } from './cars/materiales3d.js';
const VIEW = { C: { w: 768, h: 184, fov: 13.5, yaw: 0, pitch: -.025 }, L: { w: 320, h: 176, fov: 24, yaw: .17, pitch: -.055 }, R: { w: 320, h: 176, fov: 24, yaw: -.17, pitch: -.055 } };
export class Mirrors {
  constructor(renderer, scene) {
    this.r = renderer; this.s = scene; this.t = {}; this.n = 0;
    for (const k in VIEW) { const v = VIEW[k], rt = new THREE.WebGLRenderTarget(v.w, v.h, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(v.fov, v.w / v.h, .15, 6500); cam.layers.enable(CAPA_TAPADO); this.t[k] = { rt, cam, v, mat: new THREE.MeshBasicMaterial({ map: rt.texture, color: '#d3dade' }), roto: rajado(new THREE.MeshBasicMaterial({ map: rt.texture, color: '#d3dade' })) }; }
  }
  // un espejo por fotograma para no perder fluidez; el derecho solo entra en plano en pantallas muy anchas
  update(car, aspect, all, others = []) { const back = others.map(c => { const f = c.far, i = c.interior.visible, d = c.root.position.distanceTo(car.root.position); const g = c.driver?.mesh.geometry; if (d > 9) { c.setFar(true); c.interior.visible = false; pilotoLejos(c, true); } return () => { c.setFar(f); c.interior.visible = i; if (g) c.driver.mesh.geometry = g; }; }); const L = aspect > 1.95 ? ['C', 'L', 'C', 'R'] : ['C', 'L']; if (all) ['C', 'L', 'R'].forEach(k => this.draw(car, k)); else this.draw(car, L[this.n++ % L.length]); back.forEach(f => f()); }
  draw(car, k) {
    const { rt, cam, v } = this.t[k], r = this.r, p = car.mirPos[k], a = new THREE.Vector3(...p), b = new THREE.Vector3(p[0] - 10, p[1] + Math.tan(v.pitch) * 10, p[2] - Math.tan(v.yaw) * 10 ); car.root.updateMatrixWorld(true); car.chassis.localToWorld(a); car.chassis.localToWorld(b);
    cam.position.copy(a); cam.up.set(0, 1, 0).applyQuaternion(car.root.quaternion); cam.lookAt(b); const vis = car.root.visible, sh = r.shadowMap.autoUpdate, tg = r.getRenderTarget(); if (k === 'C') car.root.visible = false; r.shadowMap.autoUpdate = false; car.setMirrors(null);
    r.setRenderTarget(rt); r.clear(); r.render(this.s, cam); r.setRenderTarget(tg); r.shadowMap.autoUpdate = sh; car.root.visible = vis; car.setMirrors(this.t);
  }
}
