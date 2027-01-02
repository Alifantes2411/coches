// Lo que hace cada rueda con el suelo que pisa: humo, polvo, piedras, marcas y chispas de los bajos. Y los golpes y averías que echan algo.
// Lee el centro de sensaciones de cada coche y pinta con las reservas de FX: no crea ni suelta nada mientras se conduce.
import * as THREE from 'three';
import { MARK, PUFF } from '../fx.js';
import { clamp, smooth } from './motion.js';
import { Barro } from '../barro.js';

const _p = new THREE.Vector3(), _v = new THREE.Vector3(), FAR = 85 * 85; // m²: más allá, los rivales no levantan nubes

export class WheelSurfaceVFX {
  constructor(fx, t) { this.fx = fx; this.t = t; this.cloud = new Float32Array(64); this.stone = new Float32Array(64); }
  /** Se apunta a los topes de suspensión de un coche: `c` = { hub, car } y `n`, su número. */
  attach(c, n) {
    (c.barro ??= new Barro()).limpia(); c.barro.tierra(this.fx.tierra); c.car.setBarro?.(c.barro);
    c.hub.on('bottom', (k, w) => this.scrape(c, k, w)).on('land', k => this.scrape(c, k, 0));
    for (let i = n * 4; i < n * 4 + 4; i++) this.cloud[i] = this.stone[i] = 0;
  }
  /** Los bajos tocan el asfalto: chorro de chispas a ras de suelo, hacia atrás. */
  scrape(c, k, w) { const B = c.hub.sim.body, V = B.velocity, i = Math.max(0, w), g = c.hub.sim.contacts[i], h = c.hub.sim.hub[i]; if (c.hub.surface[i] > 1 || c.hub.wet > .5) return; this.fx.spark(B.position.x + h.x * .72, g.height + .03, B.position.z + h.z * .72, g.height, V.x * .9, V.z * .9, Math.round((5 + 20 * k) * this.t.sparks), true); }

  update(dt, c, n, eye) {
    const { fx, t } = this, h = c.hub, v = c.v, s = h.sim, B = s.body, V = B.velocity, k = c.car, root = k.root.position; fx.kick(root, V.x, V.z);
    // roce contra otro coche o el muro
    if (v.hit > (c.hit1 || 0) + .015 && h.speed > 5) { k.root.updateMatrixWorld(true); const P = k.root.localToWorld(_p.set(.6, .38, (Math.sign(v.hitSide) || 1) * .84)); fx.spark(P.x, P.y, P.z, root.y, V.x, V.z, Math.round(4 + v.hit * 22)); } c.hit1 = v.hit;
    // la carrocería se ensucia
    const out = h.grass + h.gravel + h.dirt * (.35 + .65 * h.wet); if (out > .01) k.setDirt(Math.min(.85, k.dirt + dt * h.speed * .006)); else if (k.dirt < .3) k.setDirt(k.dirt + dt * h.speed * .00003);
    // y las ruedas se llevan la tierra: la van soltando por el asfalto (src/huellas.js)
    c.barro.paso(dt, h.surface, h.weight, h.spin4, h.speed, h.wet, h.weather?.spec.snow || 0); k.setBarro?.(c.barro);
    if (root.distanceToSquared(eye) > FAR && !c.player) { for (let i = 0; i < 4; i++) fx.last[(n * 4 + i) * 8 + 7] = 0; return; }
    // vapor del radiador y, si está muy mal, humo del motor
    const sick = (1 - s.damage.power) / .42; if (sick > .10 && Math.random() < dt * (6 + 22 * sick)) { const r = (Math.random() - .5) * .7; fx.puff(B.position.x + B.fwd.x * .62 + B.right.x * r, B.position.y + .42, B.position.z + B.fwd.z * .62 + B.right.z * r, V.x * .72, V.z * .72, sick > .7 ? PUFF.engine : PUFF.steam, .16 + .30 * sick); }
    for (let i = 0; i < 4; i++) this.wheel(dt, h, n * 4 + i, i, V, B);
  }
  wheel(dt, h, id, i, V, B) {
    const { fx, t } = this, g = h.sim.contacts[i], q = h.sim.hub[i], x = B.position.x + q.x, z = B.position.z + q.z, y = g.height, sf = h.surface[i], slip = h.slip[i], lock = h.lock4[i], spin = h.spin4[i], press = clamp(h.weight[i], 0, 1.6), go = clamp(h.speed / 4, 0, 1), alive = Math.max(go, spin);
    let rate = 0, dense = 0, size = 1, kind = PUFF.rubber; const wet = h.wet, snow = h.weather?.spec.snow || 0, pool = snow ? .55 * snow : clamp(h.water[i] / 2.2, 0, 1), fast = clamp(h.speed / 26, 0, 1);
    if (sf < 2 && wet > .12) {
      // mojado: ni humo ni goma; cortina de agua que crece con la velocidad, y un golpe al pisar un charco
      fx.skid(id, x, y + .012, z, 0, 0, .1, 0, MARK.rubber); kind = PUFF.spray; const k = press < .06 ? 0 : clamp(wet * fast * fast * 1.1 + pool * Math.min(1, fast * 1.8), 0, 1.3); if (k > .05) { rate = (i > 1 ? 34 : 18) * k + 40 * pool * fast; dense = clamp((.07 + .13 * k + .14 * pool) * t.dust, 0, .5); size = .7 + .75 * k + .5 * pool; }
    } else if (sf < 2) {
      // marca: tanto más negra cuanto más desliza y más peso lleva encima
      const mark = press < .06 ? 0 : clamp((Math.max(0, slip - 1.02) / 2.1) ** 1.15 * .62 + lock * .34 + spin * .20, 0, .74) * Math.min(1.15, .45 + press * .55) * alive * t.skid; /* la rodada de aceite la pone src/huellas.js */ const K = fx.sk; K[0] = x; K[1] = y + .012; K[2] = z; K[3] = B.right.x; K[4] = B.right.z; K[5] = .165 + .02 * press; K[6] = Math.min(.85, mark); fx.stamp(id, MARK.rubber); // por la tabla y no en la llamada: así no se reserva memoria
      // humo: hace falta deslizar de verdad; la goma caliente y el bloqueo lo espesan
      const burn = (smooth(1.3, 3.2, slip) * .75 + lock * .45 + spin * .55) * alive * (.55 + .65 * h.heat[i]) * Math.min(1.2, .3 + press * .8); if (burn > .06) { rate = 14 + 62 * burn; dense = clamp(burn * .56 * t.smoke, 0, .70); size = .75 + burn * .75; }
    } else {
      const loose = sf === 3, soil = sf === 4, dig = clamp((slip - .5) * .35, 0, .8), dry = 1 - Math.min(1, wet * 1.5); kind = pool > .25 && fast > .2 ? PUFF.spray : soil ? PUFF.dirt : loose ? PUFF.gravel : PUFF.grass; if (snow) kind = PUFF.spray; // con lluvia no hay polvo: hay barro y agua
      fx.skid(id, x, y + .014, z, B.right.x, B.right.z, .19, press < .06 ? 0 : Math.min(.8, (loose ? .34 : soil ? .16 + .22 * wet : .20) + dig * .5) * go * Math.min(1.3, t.skid), soil ? MARK.dirt : loose ? MARK.gravel : MARK.grass);
      if (h.speed > 4 || spin > .2) { rate = (loose ? 46 : soil ? (i > 1 ? 34 : 8) : 18) * Math.max(fast, spin * .6) * (1 + dig) * Math.min(1.6, .3 + t.dust * .7); dense = clamp((loose ? .54 : soil ? .27 : .29) * (.5 + .5 * fast + dig * .6) * t.dust, 0, .6) * dry; size = (loose || soil ? 1.15 : .9) * (.8 + .7 * fast); if (kind === PUFF.spray) { rate = 60 * fast; dense = .26 * pool * Math.min(1.5, t.dust); } else if (dense < .02) rate = 0; }
      // terrones y piedras que saltan de la goma
      this.stone[id] += dt * (loose ? 16 : soil ? 9 + 9 * wet : 6) * Math.max(fast * (.4 + dig), spin) * t.dust; if (this.stone[id] > 1) { this.stone[id] -= 1; if (this.stone[id] > 2) this.stone[id] = 0; _p.set(x - B.fwd.x * .25, y + .10, z - B.fwd.z * .25); fx.chip(_p, _v.set(V.x * .55, 0, V.z * .55), 1, loose || soil && wet < .4 ? 'stone' : 'clod', loose || soil ? .022 : .03, null, y); }
    }
    // nubes repartidas por el camino recorrido desde la imagen anterior: a 200 km/h no salen a pegotes
    if (!rate) { this.cloud[id] = 0; return; } let acc = this.cloud[id] += dt * rate, born = Math.min(4, Math.floor(acc)); this.cloud[id] = Math.min(acc - born, 1);
    for (let j = 0; j < born; j++) { const back = Math.random() * dt; fx.puff(x - V.x * back + (Math.random() - .5) * .16, y + .10 + .05 * size, z - V.z * back + (Math.random() - .5) * .16, V.x * (kind ? .32 : .16), V.z * (kind ? .32 : .16), kind, dense * (.75 + Math.random() * .5), size * (.85 + Math.random() * .3)); }
  }
}
