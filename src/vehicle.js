// Dinámica del coche: 4 ruedas con deslizamiento combinado, transferencia de pesos, motor, cambio y ayudas suaves.
const G = 9.81, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TQ = [[600, 70], [1000, 100], [2000, 126], [3000, 139], [4000, 147], [5000, 143], [5750, 134], [6300, 120], [6800, 80]];
const torque = r => { if (r <= TQ[0][0]) return TQ[0][1]; for (let i = 0; i < TQ.length - 1; i++) if (r < TQ[i + 1][0]) return TQ[i][1] + (TQ[i + 1][1] - TQ[i][1]) * (r - TQ[i][0]) / (TQ[i + 1][0] - TQ[i][0]); return 0; };
export const SPECS = {
  c3: { m: 1050, Iz: 1420, a: 0.96, L: 2.46, h: 0.54, tw: 1.444, R: 0.302, cda: 0.72, gears: [3.42, 1.95, 1.36, 1.05, 0.85], final: 4.05, grip: 1.05 },
  p206: { m: 1025, Iz: 1360, a: 0.95, L: 2.442, h: 0.50, tw: 1.432, R: 0.298, cda: 0.65, gears: [3.42, 1.95, 1.36, 1.05, 0.85], final: 3.94, grip: 1.05 },
  fiesta: { m: 1010, Iz: 1340, a: 0.95, L: 2.446, h: 0.51, tw: 1.416, R: 0.283, cda: 0.67, gears: [3.42, 1.95, 1.36, 1.05, 0.85], final: 3.76, grip: 1.05 },
  ibiza: { m: 1060, Iz: 1430, a: 0.96, L: 2.460, h: 0.52, tw: 1.470, R: 0.300, cda: 0.68, gears: [3.42, 1.95, 1.36, 1.05, 0.85], final: 4.00, grip: 1.05 },
};
const IDLE = 850, RED = 6500;
const SURF = [{ mu: 1, rr: 1, b: 0 }, { mu: 0.94, rr: 1.4, b: 0.5 }, { mu: 0.56, rr: 9, b: 0.8 }, { mu: 0.50, rr: 34, b: 1 }];
const curve = p => Math.sin(1.55 * Math.atan(1.35 * p)); // pico ~ p=1, luego cae suave
const PEAK = 0.135, RELAX = 0.15; // deriva de máximo agarre delante; metros que rueda el neumático hasta apoyarse
// relieve del firme (m): ondulación suave del asfalto, dientes del piano y baches de hierba y grava
const wave = (s, l) => Math.sin(s * 0.83 + l * 1.7) * 0.45 + Math.sin(s * 2.31 + l * 3.1 + 1.3) * 0.33 + Math.sin(s * 5.17 - l * 2.3 + 4.1) * 0.22;
const bump = (sf, s, l) => sf === 0 ? wave(s, l) * 0.0035 : sf === 1 ? Math.sin(s * 8.4) * 0.010 + 0.006 : wave(s * 1.35, l) * (sf === 2 ? 0.020 : 0.026);

export class Vehicle {
  constructor(id, track) {
    this.id = id; this.p = SPECS[id]; this.T = track; this.x = this.z = this.th = 0; this.vx = this.vy = this.r = 0; // vy: lateral, derecha +
    this.w = [0, 0, 0, 0]; this.ax = this.ay = 0; this.gear = 1; this.rpm = IDLE; this.shiftT = 0; this.delta = 0; this.sr = [0, 0, 0, 0]; this.sa = [0, 0, 0, 0]; this.slip = [0, 0, 0, 0]; this.surf = [0, 0, 0, 0]; this.rot = [0, 0, 0, 0];
    this.pitch = this.roll = this.pv = this.rv = 0; this.thr = this.brk = 0; this.hit = 0; this.hitSide = 0; this.drag = 1; this.pr = null; this.prog = 0; this.off = false; this.hold = false; this.mul = 1; this.shifted = 0; this.power = 1;
    this.st = [0, 0, 0, 0]; this.heave = this.hv = 0; this.bz = [0, 0, 0, 0]; this.abs = 0; // deriva con retardo, suspensión, ABS actuando
  }
  place(s, lat) { const q = this.T.at(s, lat); this.x = q.x; this.z = q.z; this.th = Math.atan2(q.tz, q.tx); this.vx = this.vy = this.r = 0; this.w.fill(0); this.gear = 1; this.rpm = IDLE; this.pr = this.T.project(this.x, this.z); this.ax = this.ay = this.pitch = this.roll = this.pv = this.rv = this.heave = this.hv = this.delta = 0; this.st.fill(0); this.bz.fill(0); }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get kmh() { return Math.abs(this.vx) * 3.6; }
  steerLimit() { const v = Math.max(3, Math.abs(this.vx)); return Math.min(0.58, Math.atan(this.p.L * 1.05 * G / (v * v)) + 0.072); }
  // c: {throttle, brake, steer(-1..1) | delta, hand, raw}
  step(dt, c) {
    const p = this.p, b = p.L - p.a; let thr = this.hold ? 0 : clamp(c.throttle || 0, 0, 1), brk = this.hold ? 1 : clamp(c.brake || 0, 0, 1);
    // marcha atrás automática: freno mantenido con el coche parado
    if (!this.hold) {
      if (this.gear > 0 && this.vx < 0.6 && brk > 0.3 && thr < 0.1) this.gear = -1; else if (this.gear < 0 && thr > 0.1 && this.vx > -0.8) this.gear = 1;
      if (this.gear < 0) { const t = thr; thr = brk; brk = t; }
    }
    this.thr = thr; this.brk = brk;
    // dirección: límite según velocidad + contravolante suave
    let target; const beta = Math.abs(this.vx) > 3 ? Math.atan2(this.vy, Math.abs(this.vx)) : 0;
    if (c.delta !== undefined) target = c.delta; else { target = clamp(c.steer || 0, -1, 1) * this.steerLimit(); const e = Math.abs(beta) - 0.05; if (e > 0 && this.vx > 5) target += Math.sign(beta) * Math.min(e, 0.35) * 0.65; }
    target = clamp(target, -0.6, 0.6); if (c.delta !== undefined) { const rate = 5 * dt; this.delta += clamp(target - this.delta, -rate, rate); }
    else { // manos: más peso cuanto más rápido, pero ágiles para contravolantear; nunca más ángulo del que el neumático aprovecha
      const u = Math.abs(this.vx); if (this.vx > 6) { const tf = Math.atan2(this.vy + p.a * this.r, this.vx), m = PEAK * 1.04; target = clamp(target, tf - m, tf + m); }
      const back = Math.abs(target) < Math.abs(this.delta) || target * this.delta < 0, catching = Math.abs(beta) > 0.10; const k = catching ? 37 : back ? 37 : 34, rate = (catching ? 3.4 : 1.8 + 2.6 / (1 + (u / 12) ** 2)) * dt; this.delta += clamp((target - this.delta) * (1 - Math.exp(-dt * k)), -rate, rate);
    }

    const pr = this.pr = this.T.project(this.x, this.z, this.pr ? this.pr.i : -1), ct = Math.cos(this.th), st = Math.sin(this.th);
    // cargas
    const Fw = p.m * G, dl = p.m * this.ax * p.h / p.L, FzF = Math.max(300, Fw * b / p.L - dl), FzR = Math.max(200, Fw * p.a / p.L + dl);
    const tF = clamp(p.m * this.ay * p.h / p.tw * 0.56, -FzF * 0.46, FzF * 0.46), tR = clamp(p.m * this.ay * p.h / p.tw * 0.44, -FzR * 0.46, FzR * 0.46); // ay + (derecha) carga la izquierda
    const Fz = [FzF / 2 + tF, FzF / 2 - tF, FzR / 2 + tR, FzR / 2 - tR];
    // superficies por rueda
    const nx = -pr.tz, nz = pr.tx, wx = [p.a, p.a, -b, -b], wy = [-p.tw / 2, p.tw / 2, -p.tw / 2, p.tw / 2]; this.off = true;
    for (let i = 0; i < 4; i++) { const ox = ct * wx[i] - st * wy[i], oz = st * wx[i] + ct * wy[i], q = { ...pr, lat: pr.lat + ox * nx + oz * nz }; this.surf[i] = this.T.surface(q); this.bz[i] = this.speed > 0.5 ? bump(this.surf[i], pr.s + wx[i], q.lat) : 0; if (this.surf[i] < 2) this.off = false; }
    // motor y cambio
    const ratio = (this.gear < 0 ? -3.3 : p.gears[this.gear - 1]) * p.final, wf = (this.w[0] + this.w[1]) / 2; let er = Math.abs(wf * ratio) * 30 / Math.PI; const slipC = er < 1700 && !(this.gear > 1);
    let rpmT = slipC ? Math.max(er, IDLE + thr * 1900) : er; if (this.hold) rpmT = IDLE + (c.throttle || 0) * 4200;
    this.shiftT = Math.max(0, this.shiftT - dt); this.shifted = Math.max(0, this.shifted - dt);
    this.rpm += (clamp(rpmT, IDLE, 6900) - this.rpm) * Math.min(1, dt * (slipC || this.hold ? 9 : 26));
    if (this.gear > 0 && this.shiftT <= 0 && !this.hold) {
      const slipF = Math.max(this.sr[0], this.sr[1]); const vr = Math.abs(this.vx) / p.R * p.final * 30 / Math.PI;
      const up = 3300 + 3050 * Math.max(thr, 0.25 * 1); const cur = vr * p.gears[this.gear - 1];
      if (this.gear < 5 && cur > Math.min(up, 6350) && slipF < 0.4) { this.gear++; this.shiftT = 0.20; this.shifted = 0.25; }
      else if (this.gear > 1) { const lo = vr * p.gears[this.gear - 2]; if (lo < 2300 + 3000 * Math.max(thr, brk * 0.9)) { this.gear--; this.shiftT = 0.14; } }
    }
    let Te = 0; if (this.shiftT <= 0 && !this.hold) { const cut = this.rpm > RED ? 0 : 1; Te = torque(this.rpm) * thr * cut * this.power - (1 - thr) * (slipC ? 0 : 12 + this.rpm * 0.0055); }
    // control de tracción suave
    const smax = Math.max(this.sr[0], this.sr[1]) * Math.sign(ratio); const sl = Math.min(1, ((this.st[0] + this.st[1]) / 2 / PEAK) ** 2), tc = 0.13 * Math.max(0.5, Math.sqrt(1 - 0.75 * sl)); if (smax > tc && thr > 0) Te *= clamp(1 - (smax - tc) * 6, 0.18, 1);
    const Tax = Te * ratio * 0.90 / 2, Iw = 0.9, If = Iw + (this.shiftT <= 0 && !slipC ? 0.10 * ratio * ratio / 2 * 0.5 : 0);
    // frenos con ABS suave
    const BT = brk * p.m * G * 1.22 * p.R, ts = [BT * 0.36, BT * 0.36, BT * 0.14, BT * 0.14]; if (c.hand) { ts[2] += 1500; ts[3] += 1500; }
    let Fx = 0, Fy = 0, Mz = 0, abs = 0; const cd = Math.cos(this.delta), sd = Math.sin(this.delta);
    for (let i = 0; i < 4; i++) {
      const fr = i < 2, S = SURF[this.surf[i]], vxw = this.vx - this.r * wy[i], vyw = this.vy + this.r * wx[i];
      const vl = fr ? vxw * cd + vyw * sd : vxw, vs = fr ? -vxw * sd + vyw * cd : vyw, vd = Math.max(Math.abs(vl), 3.2);
      const mu = p.grip * this.mul * S.mu * (1.04 - 0.04 * Fz[i] / 2600), N = Fz[i];
      const sr = (this.w[i] * p.R - vl) / vd; this.st[i] += (vs / vd - this.st[i]) * Math.min(1, dt * vd / RELAX); const tan = this.st[i]; const sx = sr / 0.105, sy = tan / (fr ? 0.135 : 0.122), rho = Math.hypot(sx, sy) || 1e-6, F = mu * N * curve(rho);
      const fl = F * sx / rho, fs = -F * sy / rho; this.sr[i] = sr; this.sa[i] = tan; this.slip[i] = rho;
      // giro de rueda (semi-implícito)
      let br = ts[i]; const lim = 0.105 * Math.max(0.42, Math.sqrt(Math.max(0, 1 - 0.85 * Math.min(1, sy * sy)))); // en apoyo el ABS cede freno para que siga girando
      if (sr < -lim && Math.abs(vl) > 2.5 && !(c.hand && !fr)) { br *= clamp(1 + (sr + lim) * 9, 0.10, 1); if (brk > 0.3) abs = 1; }
      const I = fr ? If : Iw, kS = mu * N * 2.09 / 0.105 * p.R * p.R / vd; let T = (fr ? Tax : 0) - fl * p.R; let w = this.w[i] + dt * T / (I + dt * kS); const bd = dt * br / (I + dt * kS); w = Math.abs(w) <= bd ? 0 : w - Math.sign(w) * bd; this.w[i] = w; this.rot[i] += w * dt;
      const roll = 0.012 * N * S.rr * Math.tanh(vl * 0.8); const lx = fl - roll;
      const X = fr ? lx * cd - fs * sd : lx, Y = fr ? lx * sd + fs * cd : fs; Fx += X; Fy += Y; Mz += wx[i] * Y - wy[i] * X;
    }
    this.abs += (abs - this.abs) * Math.min(1, dt * 20);
    Fx -= 0.5 * 1.2 * p.cda * this.drag * this.vx * Math.abs(this.vx);
    // gravedad en pendiente
    const gt = -G * pr.grade * p.m, gx = gt * pr.tx, gz = gt * pr.tz; Fx += gx * ct + gz * st; Fy += -gx * st + gz * ct;
    // toque arcade: amortigua trompos
    Mz -= this.r * (420 + 26 * Math.abs(this.vx)) * (c.hand ? 0.35 : 1); if (Math.abs(beta) > 0.5 && this.vx > 4) Mz += Math.sign(beta) * 2600 * (Math.abs(beta) - 0.5);
    // asienta el coche: frena solo el giro que sobra respecto a la trayectoria; en derrape deja hacer
    if (this.vx > 6 && !c.hand) Mz -= p.Iz * 6 * clamp((this.vx - 6) / 14, 0, 1) * clamp(1 - (Math.abs(beta) - 0.12) / 0.12, 0, 1) * (this.r - Fy / p.m / this.vx);
    const ax = Fx / p.m, ay = Fy / p.m; this.vx += (ax + this.r * this.vy) * dt; this.vy += (ay - this.r * this.vx) * dt; this.r += Mz / p.Iz * dt;
    if (this.speed < 0.25 && thr < 0.05) { const q = Math.exp(-dt * 12); this.vx *= q; this.vy *= q; this.r *= q; }
    const kf = Math.min(1, dt * 14); this.ax += (ax - this.ax) * kf; this.ay += (ay - this.ay) * kf;
    this.x += (ct * this.vx - st * this.vy) * dt; this.z += (st * this.vx + ct * this.vy) * dt; this.th += this.r * dt;
    // balanceo y cabeceo de la carrocería
    const spr = (x, v, t, w, d) => [x + v * dt, v + (w * w * (t - x) - 2 * d * w * v) * dt];
    const z = this.bz; [this.pitch, this.pv] = spr(this.pitch, this.pv, this.ax * 0.0050 + (z[0] + z[1] - z[2] - z[3]) / 2 / p.L, 10.5, 0.36); [this.roll, this.rv] = spr(this.roll, this.rv, this.ay * 0.0090 + (z[1] + z[3] - z[0] - z[2]) / 2 / p.tw, 9.5, 0.40);
    [this.heave, this.hv] = spr(this.heave, this.hv, (z[0] + z[1] + z[2] + z[3]) / 4, 13, 0.32);
    this.hit *= Math.exp(-dt * 7); this.walls(dt);
  }
  world() { const c = Math.cos(this.th), s = Math.sin(this.th); return [c * this.vx - s * this.vy, s * this.vx + c * this.vy]; }
  setWorld(ux, uz) { const c = Math.cos(this.th), s = Math.sin(this.th); this.vx = c * ux + s * uz; this.vy = -s * ux + c * uz; }
  impulse(jx, jz, rx, rz) { const [ux, uz] = this.world(); this.setWorld(ux + jx / this.p.m, uz + jz / this.p.m); this.r += (rx * jz - rz * jx) / this.p.Iz; }
  walls() {
    const pr = this.pr, nx = -pr.tz, nz = pr.tx, ct = Math.cos(this.th), st = Math.sin(this.th);
    const lat0 = (this.x - this.T.x[pr.i]) * -this.T.tz[pr.i] + (this.z - this.T.z[pr.i]) * this.T.tx[pr.i];
    if (lat0 > -pr.bL + 2.3 && lat0 < pr.bR - 2.3) return;
    for (const [a, b] of [[1.95, -0.8], [1.95, 0.8], [-1.75, -0.8], [-1.75, 0.8]]) {
      const rx = ct * a - st * b, rz = st * a + ct * b, l = pr.lat + rx * nx + rz * nz; let n = 0, d = 0;
      if (l < -pr.bL + 0.3) { n = 1; d = -pr.bL + 0.3 - l; } else if (l > pr.bR - 0.3) { n = -1; d = l - pr.bR + 0.3; }
      if (!n) continue; const Nx = nx * n, Nz = nz * n; this.x += Nx * d * 0.6; this.z += Nz * d * 0.6;
      const [ux, uz] = this.world(), px = ux - this.r * rz, pz = uz + this.r * rx, vn = px * Nx + pz * Nz; if (vn >= 0) continue;
      const rn = rx * Nz - rz * Nx, j = -1.22 * vn / (1 / this.p.m + rn * rn / this.p.Iz), tx = -Nz, tz = Nx, vt = px * tx + pz * tz, rt = rx * tz - rz * tx, jt = clamp(-vt / (1 / this.p.m + rt * rt / this.p.Iz), -0.28 * j, 0.28 * j);
      this.impulse(Nx * j + tx * jt, Nz * j + tz * jt, rx, rz); this.hit = Math.max(this.hit, Math.min(1, -vn / 9)); this.hitSide = b;
    }
  }
}
// choques entre coches: 3 círculos por coche
const CC = [[1.10, 0.80], [0.05, 0.84], [-1.0, 0.80]];
export function collide(A, B) {
  const dx = B.x - A.x, dz = B.z - A.z; if (dx * dx + dz * dz > 20) return;
  const ca = Math.cos(A.th), sa = Math.sin(A.th), cb = Math.cos(B.th), sb = Math.sin(B.th);
  for (const [oa, ra] of CC) for (const [ob, rb] of CC) {
    const ax = ca * oa, az = sa * oa, bx = cb * ob, bz = sb * ob; let nx = B.x + bx - A.x - ax, nz = B.z + bz - A.z - az; const d = Math.hypot(nx, nz), pen = ra + rb - d; if (pen <= 0 || d < 1e-4) continue; nx /= d; nz /= d;
    A.x -= nx * pen * 0.4; A.z -= nz * pen * 0.4; B.x += nx * pen * 0.4; B.z += nz * pen * 0.4;
    const rax = ax + nx * ra, raz = az + nz * ra, rbx = bx - nx * rb, rbz = bz - nz * rb, [ux, uz] = A.world(), [wx, wz] = B.world();
    const vx = wx - B.r * rbz - ux + A.r * raz, vz = wz + B.r * rbx - uz - A.r * rax, vn = vx * nx + vz * nz; if (vn >= 0) continue;
    const na = rax * nz - raz * nx, nb = rbx * nz - rbz * nx, j = -1.15 * vn / (1 / A.p.m + 1 / B.p.m + 0.35 * (na * na / A.p.Iz + nb * nb / B.p.Iz));
    A.impulse(-nx * j, -nz * j, rax * 0.35, raz * 0.35); B.impulse(nx * j, nz * j, rbx * 0.35, rbz * 0.35); const h = Math.min(1, -vn / 7); A.hit = Math.max(A.hit, h); B.hit = Math.max(B.hit, h);
  }
}
