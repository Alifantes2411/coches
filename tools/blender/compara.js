// El coche actual y el nuevo en la misma escena, con la misma luz, la misma cámara y el mismo golpe.
import './banco.js';
import * as THREE from 'three';
import { loadModel, createCar, fichaOf } from '../../src/cars/car.js';
import '../../src/emblemas.js';
import { Damage } from '../../engine/physics/damage/damage.ts';
window.SIN_COCHES3D = true; const viejos = {}, giro = new THREE.Group(); giro.rotation.y = -Math.PI / 2;      // el actual mira a +X; el nuevo, a +Z
window.viejo = async (id, g) => {     // g = { x, z (fracciones de media longitud y media anchura), dv, nx, nz } como los recibe la física
  await loadModel(id); const c = viejos[id] ??= createCar(id, fichaOf(id).color); giro.clear(); giro.add(c.root); c.root.visible = true; c.setDamage(null); window.solo(giro); if (!g) return 0; const d = new Damage(); d.hit(g.x, g.z, g.dv, g.nx, g.nz); const t = performance.now(); c.setDamage(d); return +(performance.now() - t).toFixed(1);
};
window.viejoCuenta = id => { let t = 0, n = 0; viejos[id].root.traverseVisible(o => { if (o.isMesh) { t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; n++; } }); return { triangulos: Math.round(t), llamadas: n }; };
// para la parrilla: un coche suelto de cada clase, sin tocar la escena
const sueltos = {}; window.viejoSuelto = async id => { await loadModel(id); return sueltos[id] ??= createCar(id, fichaOf(id).color); };
const abiertos = {}; window.nuevoSuelto = async (id, n) => { const a = abiertos[id] ??= await CARGA.abreCoche(await (await fetch(`../coches/${id}.glb.gz`)).arrayBuffer(), comun), k = id + n; return sueltos[k] ??= n ? [null, (await CARGA.cargaNiveles(a, comun, T))[n - 1]] : [await CARGA.cargaCoche(a, comun, T), null]; };
