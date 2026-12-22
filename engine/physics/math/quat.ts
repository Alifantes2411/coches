/** Cuaterniones unitarios (x, y, z, w). Ejes del cuerpo: X delante, Y arriba, Z derecha (dextrógiro). */
import { type Vec3, set } from './vec3.ts';

export interface Quat { x: number; y: number; z: number; w: number }
export const quat = (): Quat => ({ x: 0, y: 0, z: 0, w: 1 });
export const copyQuat = (o: Quat, a: Quat): Quat => { o.x = a.x; o.y = a.y; o.z = a.z; o.w = a.w; return o; };

export const normalizeQuat = (q: Quat): Quat => {
  const l = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w) || 1;
  q.x /= l; q.y /= l; q.z /= l; q.w /= l;
  return q;
};

/** Integra la velocidad angular en ejes mundo: q' = ½ ω q. */
export const integrateQuat = (q: Quat, wx: number, wy: number, wz: number, dt: number): Quat => {
  const h = 0.5 * dt, { x, y, z, w } = q;
  q.x += h * (wx * w + wy * z - wz * y);
  q.y += h * (wy * w + wz * x - wx * z);
  q.z += h * (wz * w + wx * y - wy * x);
  q.w += h * (-wx * x - wy * y - wz * z);
  return normalizeQuat(q);
};

/** Extrae los tres ejes del cuerpo en coordenadas del mundo. */
export const axesFromQuat = (q: Quat, fwd: Vec3, up: Vec3, right: Vec3): void => {
  const { x, y, z, w } = q;
  set(fwd, 1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y));
  set(up, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
  set(right, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y));
};

/** Construye el cuaternión a partir de una base ortonormal (fwd, up, right). */
export const quatFromAxes = (q: Quat, f: Vec3, u: Vec3, r: Vec3): Quat => {
  const t = f.x + u.y + r.z;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q.w = s / 4; q.x = (u.z - r.y) / s; q.y = (r.x - f.z) / s; q.z = (f.y - u.x) / s;
  } else if (f.x > u.y && f.x > r.z) {
    const s = Math.sqrt(1 + f.x - u.y - r.z) * 2;
    q.w = (u.z - r.y) / s; q.x = s / 4; q.y = (u.x + f.y) / s; q.z = (r.x + f.z) / s;
  } else if (u.y > r.z) {
    const s = Math.sqrt(1 + u.y - f.x - r.z) * 2;
    q.w = (r.x - f.z) / s; q.x = (u.x + f.y) / s; q.y = s / 4; q.z = (r.y + u.z) / s;
  } else {
    const s = Math.sqrt(1 + r.z - f.x - u.y) * 2;
    q.w = (f.y - u.x) / s; q.x = (r.x + f.z) / s; q.y = (r.y + u.z) / s; q.z = s / 4;
  }
  return normalizeQuat(q);
};

/** Interpolación lineal normalizada por el camino corto; exacta de sobra entre dos ticks consecutivos. */
export const nlerp = (o: Quat, a: Quat, b: Quat, t: number): Quat => {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -t : t, k = 1 - t;
  o.x = a.x * k + b.x * s; o.y = a.y * k + b.y * s; o.z = a.z * k + b.z * s; o.w = a.w * k + b.w * s;
  return normalizeQuat(o);
};
