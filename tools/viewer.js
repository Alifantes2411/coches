import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '../src/emblemas.js';
import { adopt, createCar, MODELS } from '../src/cars/car.js';
import { loadPieces } from '../src/cars/piezas.js';
import { supply } from '../src/cars/externo.js';
import { stockLook } from '../src/aspecto.js';
import { sculpt } from '../src/cars/plantilla.js'; // aquí se esculpe al momento, sin pasar por el horno
const q = new URLSearchParams(location.hash.slice(1));
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.appendChild(r.domElement); document.body.style.margin = 0;
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#9fb4c8'); const pm = new THREE.PMREMGenerator(r);
// entorno exterior sencillo
const es = new THREE.Scene(); const sg = new THREE.SphereGeometry(50, 64, 32); es.add(new THREE.Mesh(sg, new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){vec3 d=normalize(v);vec3 s=mix(vec3(.75,.85,1.),vec3(.18,.36,.75),pow(max(d.y,0.),.5))*1.3;vec3 g=vec3(.16,.17,.15);float t=.04+.03*sin(atan(d.z,d.x)*13.)+.02*sin(atan(d.z,d.x)*37.);vec3 c=d.y<0.?g:(d.y<t?vec3(.08,.12,.05):s);c+=vec3(1.,.9,.7)*pow(max(dot(d,normalize(vec3(.5,.7,.6))),0.),600.)*60.;gl_FragColor=vec4(c,1.);}' })));
sc.environment = pm.fromScene(es, 0, 0.1, 100).texture;
const sun = new THREE.DirectionalLight('#fff3e0', 3.2); sun.position.set(5, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sc.add(sun);
const fl = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#55585c', roughness: .9 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.03, 200);
const cars = {}; globalThis.STATS = 1;
window.show = (id, color, pos, tgt, fov = 30, o = {}) => {
  const t0 = performance.now(); for (const k in cars) cars[k].root.visible = false; const c = cars[id] ||= (adopt(id, sculpt(id)), createCar(id, color)); sc.add(c.root); c.root.visible = true; c.setColor(o.color || color); c.setLook(o.look && { ...stockLook(), ...o.look }); c.setCockpit(!!o.cockpit); c.setBrake(o.brake || 0); c.setLights(o.lights || 0); c.setDamage(o.hit ? { version: 1, level: 1, toe: [0, 0, 0, 0], camber: [0, 0, 0, 0], scrape: o.hit.map(v => v * .9), ratio: (i, k) => k ? o.hit[i] : o.hit[i], partLevel: () => 1 } : null);
  c.wheels.forEach(w => { if (w.front) w.pivot.rotation.y = o.steer || 0; }); if (c.steer) c.steer.rotation.z = (o.steer || 0) * 8;
  for (let i = 0; i < 4; i++) c.spin(i, .3, o.spin || 0); if (o.cluster) o.cluster(c); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...tgt); r.render(sc, cam); return Math.round(performance.now() - t0) + 'ms tris ' + r.info.render.triangles + ' calls ' + r.info.render.calls;
};
import { drawCluster } from '../src/cars/car.js'; window.cluster = (id) => drawCluster(cars[id].cluster, 87, 4200, '3');
// cámara idéntica a la de una foto de referencia
window.resize = (w, h) => { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
window.showPose = (id, color, P) => { window.show(id, color, [5, 1, 5], [0, 0, 0]); cam.up.set(0, 1, 0); cam.position.set(...P.pos); cam.fov = 2 * Math.atan(P.wh[1] / 2 / (P.f * P.wh[0])) * 180 / Math.PI; cam.lookAt(P.pos[0] + Math.cos(P.pitch) * Math.cos(P.yaw), P.pos[1] + Math.sin(P.pitch), P.pos[2] + Math.cos(P.pitch) * Math.sin(P.yaw)); cam.rotateZ(P.roll); cam.updateProjectionMatrix(); const t = performance.now(); r.render(sc, cam); return Math.round(performance.now() - t) + 'ms ' + r.info.render.triangles; };
window.spec = id => MODELS[id]; Promise.all([loadPieces(), ...Object.entries(window.EXTERNOS || {}).map(([k, s]) => supply(k, Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer))]).then(() => window.ready = true);
